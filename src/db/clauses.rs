use sqlx::{sqlite::SqliteRow, Row, SqlitePool, Result};
use uuid::Uuid;
use crate::models::{ExtractedClause, ClausePattern};
use chrono::{DateTime, NaiveDateTime, TimeZone, Utc};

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

fn map_extracted_clause(row: &SqliteRow) -> ExtractedClause {
    let id_str: String = row.try_get("id").unwrap_or_default();
    let document_id_str: String = row.try_get("document_id").unwrap_or_default();
    let created_at_str: String = row.try_get("created_at").unwrap_or_default();
    let start_position = row.try_get::<Option<i64>, _>("start_position").unwrap_or(None).map(|v| v as i32);
    let end_position = row.try_get::<Option<i64>, _>("end_position").unwrap_or(None).map(|v| v as i32);

    ExtractedClause {
        id: Uuid::parse_str(&id_str).unwrap_or_else(|_| Uuid::nil()),
        document_id: Uuid::parse_str(&document_id_str).unwrap_or_else(|_| Uuid::nil()),
        clause_type: row.try_get("clause_type").unwrap_or_default(),
        clause_text: row.try_get("clause_text").unwrap_or_default(),
        original_language: row.try_get("original_language").unwrap_or_default(),
        english_translation: row.try_get("english_translation").unwrap_or(None),
        start_position,
        end_position,
        confidence_score: row.try_get::<f64, _>("confidence_score").unwrap_or(0.0) as f32,
        risk_level: row.try_get("risk_level").unwrap_or_default(),
        created_at: parse_datetime(&created_at_str),
    }
}

fn map_clause_pattern(row: &SqliteRow) -> ClausePattern {
    let id_str: String = row.try_get("id").unwrap_or_default();
    let created_at_str: String = row.try_get("created_at").unwrap_or_default();
    let updated_at_str: String = row.try_get("updated_at").unwrap_or_default();
    let is_active = row.try_get::<i64, _>("is_active").unwrap_or(0) != 0;

    ClausePattern {
        id: Uuid::parse_str(&id_str).unwrap_or_else(|_| Uuid::nil()),
        name: row.try_get("name").unwrap_or_default(),
        pattern_type: row.try_get("pattern_type").unwrap_or_default(),
        pattern_text: row.try_get("pattern_text").unwrap_or_default(),
        language: row.try_get("language").unwrap_or_default(),
        clause_category: row.try_get("clause_category").unwrap_or_default(),
        severity: row.try_get("severity").unwrap_or_default(),
        description: row.try_get("description").unwrap_or_default(),
        legal_basis: row.try_get("legal_basis").unwrap_or(None),
        is_active,
        created_at: parse_datetime(&created_at_str),
        updated_at: parse_datetime(&updated_at_str),
    }
}

pub async fn insert_extracted_clause(pool: &SqlitePool, clause: ExtractedClause) -> Result<ExtractedClause> {
    let row = sqlx::query(
        r#"
        INSERT INTO extracted_clauses (
            id, document_id, clause_type, clause_text, original_language,
            english_translation, start_position, end_position, confidence_score,
            risk_level, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
        "#
    )
    .bind(clause.id)
    .bind(clause.document_id)
    .bind(clause.clause_type)
    .bind(clause.clause_text)
    .bind(clause.original_language)
    .bind(clause.english_translation)
    .bind(clause.start_position)
    .bind(clause.end_position)
    .bind(clause.confidence_score)
    .bind(clause.risk_level)
    .bind(clause.created_at)
    .fetch_one(pool)
    .await?;

    Ok(map_extracted_clause(&row))
}

pub async fn get_clauses_by_document(pool: &SqlitePool, document_id: Uuid) -> Result<Vec<ExtractedClause>> {
    let rows = sqlx::query(
        "SELECT * FROM extracted_clauses WHERE document_id = $1 ORDER BY start_position",
    )
    .bind(document_id)
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_extracted_clause(&r)).collect())
}

pub async fn get_clauses_by_type(pool: &SqlitePool, clause_type: &str) -> Result<Vec<ExtractedClause>> {
    let rows = sqlx::query(
        "SELECT * FROM extracted_clauses WHERE clause_type = $1 ORDER BY confidence_score DESC",
    )
    .bind(clause_type)
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_extracted_clause(&r)).collect())
}

pub async fn get_high_risk_clauses(pool: &SqlitePool) -> Result<Vec<ExtractedClause>> {
    let rows = sqlx::query(
        "SELECT * FROM extracted_clauses WHERE risk_level IN ('high', 'critical') ORDER BY confidence_score DESC"
    )
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_extracted_clause(&r)).collect())
}

pub async fn insert_clause_pattern(pool: &SqlitePool, pattern: ClausePattern) -> Result<ClausePattern> {
    let row = sqlx::query(
        r#"
        INSERT INTO clause_patterns (
            id, name, pattern_type, pattern_text, language, clause_category,
            severity, description, legal_basis, is_active, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
        "#
    )
    .bind(pattern.id)
    .bind(pattern.name)
    .bind(pattern.pattern_type)
    .bind(pattern.pattern_text)
    .bind(pattern.language)
    .bind(pattern.clause_category)
    .bind(pattern.severity)
    .bind(pattern.description)
    .bind(pattern.legal_basis)
    .bind(pattern.is_active)
    .bind(pattern.created_at)
    .bind(pattern.updated_at)
    .fetch_one(pool)
    .await?;

    Ok(map_clause_pattern(&row))
}

pub async fn get_active_patterns(pool: &SqlitePool) -> Result<Vec<ClausePattern>> {
    let rows = sqlx::query(
        "SELECT * FROM clause_patterns WHERE is_active = true ORDER BY clause_category, severity DESC"
    )
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_clause_pattern(&r)).collect())
}

pub async fn search_clauses(pool: &SqlitePool, search_term: &str) -> Result<Vec<ExtractedClause>> {
    let rows = sqlx::query(
        r#"
        SELECT * FROM extracted_clauses 
        WHERE clause_text LIKE $1 
           OR english_translation LIKE $1
        ORDER BY confidence_score DESC
        LIMIT 100
        "#,
    )
    .bind(format!("%{}%", search_term))
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_extracted_clause(&r)).collect())
}

pub async fn update_clause_translation(pool: &SqlitePool, clause_id: Uuid, translation: &str) -> Result<()> {
    sqlx::query!(
        "UPDATE extracted_clauses SET english_translation = $1 WHERE id = $2",
        translation,
        clause_id
    )
    .execute(pool)
    .await?;

    Ok(())
}

pub async fn get_clause_statistics(pool: &SqlitePool) -> Result<ClauseStatistics> {
    let stats = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as total_clauses,
            COUNT(CASE WHEN clause_type = 'fx_risk' THEN 1 END) as fx_risk_count,
            COUNT(CASE WHEN clause_type = 'transparency' THEN 1 END) as transparency_count,
            COUNT(CASE WHEN risk_level = 'critical' THEN 1 END) as critical_count,
            COUNT(CASE WHEN risk_level = 'high' THEN 1 END) as high_risk_count,
            AVG(confidence_score) as avg_confidence
        FROM extracted_clauses
        "#
    )
    .fetch_one(pool)
    .await?;

    Ok(ClauseStatistics {
        total_clauses: stats.try_get::<i64, _>("total_clauses").unwrap_or(0) as i32,
        fx_risk_count: stats.try_get::<i64, _>("fx_risk_count").unwrap_or(0) as i32,
        transparency_count: stats.try_get::<i64, _>("transparency_count").unwrap_or(0) as i32,
        critical_count: stats.try_get::<i64, _>("critical_count").unwrap_or(0) as i32,
        high_risk_count: stats.try_get::<i64, _>("high_risk_count").unwrap_or(0) as i32,
        avg_confidence: stats.try_get::<f64, _>("avg_confidence").unwrap_or(0.0) as f32,
    })
}

#[derive(Debug, serde::Serialize)]
pub struct ClauseStatistics {
    pub total_clauses: i32,
    pub fx_risk_count: i32,
    pub transparency_count: i32,
    pub critical_count: i32,
    pub high_risk_count: i32,
    pub avg_confidence: f32,
}
