use sqlx::{sqlite::SqliteRow, QueryBuilder, Row, SqlitePool, Result};
use serde_json;
use uuid::Uuid;
use chrono::{DateTime, NaiveDateTime, TimeZone, Utc};
use crate::models::{LegalCase, CaseSearchRequest, CaseMatch};

fn parse_datetime(value: &str) -> DateTime<Utc> {
    if value.is_empty() {
        return Utc::now();
    }
    if let Ok(dt) = DateTime::parse_from_rfc3339(value) {
        return dt.with_timezone(&Utc);
    }
    if let Ok(naive) = NaiveDateTime::parse_from_str(value, "%Y-%m-%d %H:%M:%S") {
        return Utc.from_utc_datetime(&naive);
    }
    Utc::now()
}

fn map_legal_case(row: &SqliteRow) -> LegalCase {
    let id_str: String = row.try_get("id").unwrap_or_default();
    let date_str: String = row.try_get("date").unwrap_or_default();
    let created_at_str: String = row.try_get("created_at").unwrap_or_default();
    let updated_at_str: String = row.try_get("updated_at").unwrap_or_default();
    let significance_score = row
        .try_get::<Option<f64>, _>("significance_score")
        .unwrap_or(None)
        .map(|v| v as f32);

    LegalCase {
        id: Uuid::parse_str(&id_str).unwrap_or_else(|_| Uuid::nil()),
        case_number: row.try_get("case_number").unwrap_or_default(),
        case_name: row.try_get("case_name").unwrap_or_default(),
        country: row.try_get("country").unwrap_or_default(),
        date: parse_datetime(&date_str),
        currency: row.try_get("currency").unwrap_or_default(),
        key_ruling: row.try_get("key_ruling").unwrap_or_default(),
        full_text: row.try_get("full_text").unwrap_or(None),
        court: row.try_get("court").unwrap_or(None),
        case_type: row.try_get("case_type").unwrap_or_default(),
        significance_score,
        embedding: None,
        created_at: parse_datetime(&created_at_str),
        updated_at: parse_datetime(&updated_at_str),
    }
}

pub async fn insert_case(pool: &SqlitePool, case: LegalCase) -> Result<LegalCase> {
    let row = sqlx::query(
        r#"
        INSERT INTO legal_cases (
            id, case_number, case_name, country, date, currency, 
            key_ruling, full_text, court, case_type, significance_score,
            created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING *
        "#
    )
    .bind(case.id)
    .bind(case.case_number)
    .bind(case.case_name)
    .bind(case.country)
    .bind(case.date)
    .bind(case.currency)
    .bind(case.key_ruling)
    .bind(case.full_text)
    .bind(case.court)
    .bind(case.case_type)
    .bind(case.significance_score)
    .bind(case.created_at)
    .bind(case.updated_at)
    .fetch_one(pool)
    .await?;

    Ok(map_legal_case(&row))
}

pub async fn get_case_by_id(pool: &SqlitePool, id: Uuid) -> Result<Option<LegalCase>> {
    let row = sqlx::query("SELECT * FROM legal_cases WHERE id = $1")
        .bind(id)
        .fetch_optional(pool)
        .await?;

    Ok(row.map(|r| map_legal_case(&r)))
}

pub async fn get_all_cases(pool: &SqlitePool, limit: Option<i32>) -> Result<Vec<LegalCase>> {
    let limit = limit.unwrap_or(100);
    
    let rows = sqlx::query("SELECT * FROM legal_cases ORDER BY date DESC LIMIT $1")
        .bind(limit as i64)
        .fetch_all(pool)
        .await?;

    Ok(rows.into_iter().map(|r| map_legal_case(&r)).collect())
}

/// Search cases with filters (CODEX fix: filters were built but then discarded)
pub async fn search_cases(pool: &SqlitePool, request: CaseSearchRequest) -> Result<Vec<LegalCase>> {
    let limit = request.limit.unwrap_or(50) as i64;
    let mut qb = QueryBuilder::new("SELECT * FROM legal_cases");
    let mut has_filters = false;

    let query = request.query.trim();
    if !query.is_empty() {
        let search_term = format!("%{}%", query);
        qb.push(" WHERE (case_name LIKE ")
            .push_bind(search_term.clone())
            .push(" OR key_ruling LIKE ")
            .push_bind(search_term.clone())
            .push(" OR full_text LIKE ")
            .push_bind(search_term)
            .push(")");
        has_filters = true;
    }

    if let Some(country) = &request.country {
        qb.push(if has_filters { " AND " } else { " WHERE " })
            .push("country = ")
            .push_bind(country);
        has_filters = true;
    }

    if let Some(currency) = &request.currency {
        let currency_terms: Vec<String> = currency
            .split(',')
            .map(|c| c.trim().to_string())
            .filter(|c| !c.is_empty())
            .collect();

        if !currency_terms.is_empty() {
            qb.push(if has_filters { " AND (" } else { " WHERE (" });
            for (idx, term) in currency_terms.iter().enumerate() {
                if idx > 0 {
                    qb.push(" OR ");
                }
                let pattern = format!("%{}%", term);
                qb.push("currency LIKE ").push_bind(pattern);
            }
            qb.push(")");
            has_filters = true;
        }
    }

    if let Some(case_type) = &request.case_type {
        qb.push(if has_filters { " AND " } else { " WHERE " })
            .push("case_type = ")
            .push_bind(case_type);
        has_filters = true;
    }

    if let Some(date_from) = &request.date_from {
        qb.push(if has_filters { " AND " } else { " WHERE " })
            .push("date >= ")
            .push_bind(date_from);
        has_filters = true;
    }

    if let Some(date_to) = &request.date_to {
        qb.push(if has_filters { " AND " } else { " WHERE " })
            .push("date <= ")
            .push_bind(date_to);
        has_filters = true;
    }

    qb.push(" ORDER BY CASE WHEN significance_score IS NULL THEN 1 ELSE 0 END, significance_score DESC, date DESC");
    qb.push(" LIMIT ").push_bind(limit);

    let rows = qb.build().fetch_all(pool).await?;

    Ok(rows.into_iter().map(|r| map_legal_case(&r)).collect())
}

pub async fn get_fx_related_cases(pool: &SqlitePool) -> Result<Vec<LegalCase>> {
    let rows = sqlx::query(
        r#"
        SELECT * FROM legal_cases 
        WHERE (currency = 'CHF' OR currency = 'EUR' OR currency = 'USD' OR currency = 'GBP') 
           OR case_name LIKE '%foreign%currency%'
           OR case_name LIKE '%deviza%'
           OR key_ruling LIKE '%currency%'
           OR key_ruling LIKE '%exchange%rate%'
        ORDER BY date DESC
        "#
    )
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_legal_case(&r)).collect())
}

pub async fn update_case_embedding(pool: &SqlitePool, case_id: Uuid, embedding: Vec<f32>) -> Result<()> {
    let embedding_json = serde_json::to_string(&embedding).unwrap_or_else(|_| "[]".to_string());
    sqlx::query("UPDATE legal_cases SET embedding = $1 WHERE id = $2")
        .bind(embedding_json)
        .bind(case_id)
        .execute(pool)
        .await?;

    Ok(())
}

pub async fn find_similar_cases(pool: &SqlitePool, embedding: Vec<f32>, limit: i32) -> Result<Vec<CaseMatch>> {
    // Note: This requires pgvector extension for efficient similarity search
    // For now, we'll use a simplified approach
    let cases = get_fx_related_cases(pool).await?;
    
    // In production, this would use vector similarity search
    let matches: Vec<CaseMatch> = cases.into_iter()
        .take(limit as usize)
        .map(|case| CaseMatch {
            similarity_score: 0.8, // Placeholder
            matching_clauses: vec!["currency risk".to_string()],
            relevance_explanation: "Related to foreign currency mortgage terms".to_string(),
            case,
        })
        .collect();

    Ok(matches)
}
