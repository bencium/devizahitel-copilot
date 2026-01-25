use sqlx::{sqlite::SqliteRow, Row, SqlitePool, Result};
use uuid::Uuid;
use crate::models::Document;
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

fn map_document(row: &SqliteRow) -> Document {
    let id_str: String = row.try_get("id").unwrap_or_default();
    let created_at_str: String = row.try_get("created_at").unwrap_or_default();
    let updated_at_str: String = row.try_get("updated_at").unwrap_or_default();

    Document {
        id: Uuid::parse_str(&id_str).unwrap_or_else(|_| Uuid::nil()),
        filename: row.try_get("filename").unwrap_or_default(),
        content_type: row.try_get("content_type").unwrap_or_default(),
        file_size: row.try_get("file_size").unwrap_or(0),
        original_text: row.try_get("original_text").unwrap_or(None),
        extracted_text: row.try_get("extracted_text").unwrap_or(None),
        document_type: row.try_get("document_type").unwrap_or_default(),
        language: row.try_get("language").unwrap_or_default(),
        client_id: row.try_get("client_id").unwrap_or(None),
        case_reference: row.try_get("case_reference").unwrap_or(None),
        processing_status: row.try_get("processing_status").unwrap_or_default(),
        error_message: row.try_get("error_message").unwrap_or(None),
        created_at: parse_datetime(&created_at_str),
        updated_at: parse_datetime(&updated_at_str),
    }
}

pub async fn insert_document(pool: &SqlitePool, document: Document) -> Result<Document> {
    let row = sqlx::query(
        r#"
        INSERT INTO documents (
            id, filename, content_type, file_size, original_text, extracted_text,
            document_type, language, client_id, case_reference, processing_status,
            error_message, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *
        "#
    )
    .bind(document.id)
    .bind(document.filename)
    .bind(document.content_type)
    .bind(document.file_size)
    .bind(document.original_text)
    .bind(document.extracted_text)
    .bind(document.document_type)
    .bind(document.language)
    .bind(document.client_id)
    .bind(document.case_reference)
    .bind(document.processing_status)
    .bind(document.error_message)
    .bind(document.created_at)
    .bind(document.updated_at)
    .fetch_one(pool)
    .await?;

    Ok(map_document(&row))
}

pub async fn get_document_by_id(pool: &SqlitePool, id: Uuid) -> Result<Option<Document>> {
    let row = sqlx::query(
        "SELECT * FROM documents WHERE id = $1",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;

    Ok(row.map(|r| map_document(&r)))
}

pub async fn get_documents(
    pool: &SqlitePool, 
    limit: Option<i32>, 
    offset: Option<i32>, 
    status: Option<&str>
) -> Result<Vec<Document>> {
    let limit = limit.unwrap_or(50);
    let offset = offset.unwrap_or(0);

    let rows = if let Some(status_filter) = status {
        sqlx::query(
            "SELECT * FROM documents WHERE processing_status = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3",
        )
        .bind(status_filter)
        .bind(limit as i64)
        .bind(offset as i64)
        .fetch_all(pool)
        .await?
    } else {
        sqlx::query(
            "SELECT * FROM documents ORDER BY created_at DESC LIMIT $1 OFFSET $2",
        )
        .bind(limit as i64)
        .bind(offset as i64)
        .fetch_all(pool)
        .await?
    };

    Ok(rows.into_iter().map(|r| map_document(&r)).collect())
}

pub async fn update_document_status(pool: &SqlitePool, id: Uuid, status: &str) -> Result<()> {
    sqlx::query!(
        "UPDATE documents SET processing_status = $1, updated_at = datetime('now') WHERE id = $2",
        status,
        id
    )
    .execute(pool)
    .await?;

    Ok(())
}

pub async fn update_document_text(pool: &SqlitePool, id: Uuid, extracted_text: &str) -> Result<()> {
    sqlx::query!(
        "UPDATE documents SET extracted_text = $1, updated_at = datetime('now') WHERE id = $2",
        extracted_text,
        id
    )
    .execute(pool)
    .await?;

    Ok(())
}

pub async fn get_documents_by_client(pool: &SqlitePool, client_id: &str) -> Result<Vec<Document>> {
    let rows = sqlx::query(
        "SELECT * FROM documents WHERE client_id = $1 ORDER BY created_at DESC",
    )
    .bind(client_id)
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_document(&r)).collect())
}

pub async fn get_documents_by_type(pool: &SqlitePool, document_type: &str) -> Result<Vec<Document>> {
    let rows = sqlx::query(
        "SELECT * FROM documents WHERE document_type = $1 ORDER BY created_at DESC",
    )
    .bind(document_type)
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(|r| map_document(&r)).collect())
}
