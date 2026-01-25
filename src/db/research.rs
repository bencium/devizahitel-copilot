use sqlx::{sqlite::SqliteRow, Row, SqlitePool, Result};
use uuid::Uuid;
use crate::models::{ResearchSheet, GeneratedPleading};
use chrono::{DateTime, NaiveDateTime, TimeZone, Utc};
use serde_json::Value;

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

fn parse_json(value: &str) -> Value {
    serde_json::from_str(value).unwrap_or_else(|_| Value::String(value.to_string()))
}

fn map_research_sheet(row: &SqliteRow) -> ResearchSheet {
    let id_str: String = row.try_get("id").unwrap_or_default();
    let document_id_str: String = row.try_get("document_id").unwrap_or_default();
    let generated_at_str: String = row.try_get("generated_at").unwrap_or_default();
    let created_at_str: String = row.try_get("created_at").unwrap_or_default();
    let updated_at_str: String = row.try_get("updated_at").unwrap_or_default();
    let legal_findings_str: String = row.try_get("legal_findings").unwrap_or_else(|_| "{}".to_string());
    let precedent_citations_str: String = row.try_get("precedent_citations").unwrap_or_else(|_| "[]".to_string());
    let recommended_actions_str: String = row.try_get("recommended_actions").unwrap_or_else(|_| "[]".to_string());

    ResearchSheet {
        id: Uuid::parse_str(&id_str).unwrap_or_else(|_| Uuid::nil()),
        document_id: Uuid::parse_str(&document_id_str).unwrap_or_else(|_| Uuid::nil()),
        case_reference: row.try_get("case_reference").unwrap_or(None),
        client_name: row.try_get("client_name").unwrap_or(None),
        generated_at: parse_datetime(&generated_at_str),
        analysis_summary: row.try_get("analysis_summary").unwrap_or_default(),
        legal_findings: parse_json(&legal_findings_str),
        precedent_citations: parse_json(&precedent_citations_str),
        recommended_actions: parse_json(&recommended_actions_str),
        draft_pleading: row.try_get("draft_pleading").unwrap_or(None),
        confidence_score: row.try_get::<f64, _>("confidence_score").unwrap_or(0.0) as f32,
        created_at: parse_datetime(&created_at_str),
        updated_at: parse_datetime(&updated_at_str),
    }
}

fn map_generated_pleading(row: &SqliteRow) -> GeneratedPleading {
    let id_str: String = row.try_get("id").unwrap_or_default();
    let research_sheet_id_str: String = row.try_get("research_sheet_id").unwrap_or_default();
    let generated_at_str: String = row.try_get("generated_at").unwrap_or_default();
    let citations_str: String = row.try_get("citations").unwrap_or_else(|_| "[]".to_string());
    let citations: Vec<crate::models::Citation> = serde_json::from_str(&citations_str).unwrap_or_default();

    GeneratedPleading {
        id: Uuid::parse_str(&id_str).unwrap_or_else(|_| Uuid::nil()),
        research_sheet_id: Uuid::parse_str(&research_sheet_id_str).unwrap_or_else(|_| Uuid::nil()),
        pleading_type: row.try_get("pleading_type").unwrap_or_default(),
        title: row.try_get("title").unwrap_or_default(),
        content: row.try_get("content").unwrap_or_default(),
        citations,
        generated_at: parse_datetime(&generated_at_str),
    }
}

pub async fn insert_research_sheet(pool: &SqlitePool, sheet: ResearchSheet) -> Result<ResearchSheet> {
    let row = sqlx::query(
        r#"
        INSERT INTO research_sheets (
            id, document_id, case_reference, client_name, generated_at,
            analysis_summary, legal_findings, precedent_citations,
            recommended_actions, draft_pleading, confidence_score,
            created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING *
        "#,
    )
    .bind(sheet.id)
    .bind(sheet.document_id)
    .bind(sheet.case_reference)
    .bind(sheet.client_name)
    .bind(sheet.generated_at)
    .bind(sheet.analysis_summary)
    .bind(serde_json::to_string(&sheet.legal_findings).unwrap_or_else(|_| "{}".to_string()))
    .bind(serde_json::to_string(&sheet.precedent_citations).unwrap_or_else(|_| "[]".to_string()))
    .bind(serde_json::to_string(&sheet.recommended_actions).unwrap_or_else(|_| "[]".to_string()))
    .bind(sheet.draft_pleading)
    .bind(sheet.confidence_score)
    .bind(sheet.created_at)
    .bind(sheet.updated_at)
    .fetch_one(pool)
    .await?;

    Ok(map_research_sheet(&row))
}

pub async fn get_research_sheet_by_document(pool: &SqlitePool, document_id: Uuid) -> Result<Option<ResearchSheet>> {
    let row = sqlx::query(
        "SELECT * FROM research_sheets WHERE document_id = $1 ORDER BY created_at DESC LIMIT 1",
    )
    .bind(document_id)
    .fetch_optional(pool)
    .await?;

    Ok(row.map(|r| map_research_sheet(&r)))
}

pub async fn get_research_sheet_by_id(pool: &SqlitePool, id: Uuid) -> Result<Option<ResearchSheet>> {
    let row = sqlx::query(
        "SELECT * FROM research_sheets WHERE id = $1",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;

    Ok(row.map(|r| map_research_sheet(&r)))
}

pub async fn update_research_sheet(pool: &SqlitePool, sheet: ResearchSheet) -> Result<ResearchSheet> {
    let row = sqlx::query(
        r#"
        UPDATE research_sheets SET
            case_reference = $2,
            client_name = $3,
            analysis_summary = $4,
            legal_findings = $5,
            precedent_citations = $6,
            recommended_actions = $7,
            draft_pleading = $8,
            confidence_score = $9,
            updated_at = datetime('now')
        WHERE id = $1
        RETURNING *
        "#,
    )
    .bind(sheet.id)
    .bind(sheet.case_reference)
    .bind(sheet.client_name)
    .bind(sheet.analysis_summary)
    .bind(serde_json::to_string(&sheet.legal_findings).unwrap_or_else(|_| "{}".to_string()))
    .bind(serde_json::to_string(&sheet.precedent_citations).unwrap_or_else(|_| "[]".to_string()))
    .bind(serde_json::to_string(&sheet.recommended_actions).unwrap_or_else(|_| "[]".to_string()))
    .bind(sheet.draft_pleading)
    .bind(sheet.confidence_score)
    .fetch_one(pool)
    .await?;

    Ok(map_research_sheet(&row))
}

pub async fn insert_generated_pleading(pool: &SqlitePool, pleading: GeneratedPleading) -> Result<GeneratedPleading> {
    let row = sqlx::query(
        r#"
        INSERT INTO generated_pleadings (
            id, research_sheet_id, pleading_type, title, content, citations, generated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
        "#,
    )
    .bind(pleading.id)
    .bind(pleading.research_sheet_id)
    .bind(pleading.pleading_type)
    .bind(pleading.title)
    .bind(pleading.content)
    .bind(serde_json::to_string(&pleading.citations).unwrap_or_else(|_| "[]".to_string()))
    .bind(pleading.generated_at)
    .fetch_one(pool)
    .await?;

    Ok(map_generated_pleading(&row))
}

pub async fn get_pleadings_by_research_sheet(pool: &SqlitePool, research_sheet_id: Uuid) -> Result<Vec<GeneratedPleading>> {
    let rows = sqlx::query(
        "SELECT * FROM generated_pleadings WHERE research_sheet_id = $1 ORDER BY generated_at DESC",
    )
    .bind(research_sheet_id)
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_generated_pleading(&r)).collect())
}

pub async fn get_all_research_sheets(pool: &SqlitePool, limit: Option<i32>) -> Result<Vec<ResearchSheet>> {
    let limit = limit.unwrap_or(50);
    
    let rows = sqlx::query(
        "SELECT * FROM research_sheets ORDER BY created_at DESC LIMIT $1",
    )
    .bind(limit as i64)
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_research_sheet(&r)).collect())
}

pub async fn search_research_sheets(pool: &SqlitePool, search_term: &str) -> Result<Vec<ResearchSheet>> {
    let rows = sqlx::query(
        r#"
        SELECT * FROM research_sheets 
        WHERE analysis_summary LIKE $1 
           OR case_reference LIKE $1
           OR client_name LIKE $1
        ORDER BY confidence_score DESC, created_at DESC
        LIMIT 100
        "#,
    )
    .bind(format!("%{}%", search_term))
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_research_sheet(&r)).collect())
}
