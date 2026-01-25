use sqlx::SqlitePool;
use anyhow::Result;
use crate::ai::MultiCaseAnalysis;

pub async fn save_analysis_session(pool: &SqlitePool, analysis: &MultiCaseAnalysis) -> Result<()> {
    let analysis_json = serde_json::to_string(analysis)?;

    sqlx::query!(
        r#"
        INSERT INTO analysis_sessions (analysis_json, analysis_date, status)
        VALUES ($1, $2, $3)
        "#,
        analysis_json,
        analysis.analysis_date,
        "completed"
    )
    .execute(pool)
    .await?;

    Ok(())
}

pub async fn load_latest_analysis_session(pool: &SqlitePool) -> Result<Option<MultiCaseAnalysis>> {
    let row = sqlx::query!(
        r#"
        SELECT analysis_json
        FROM analysis_sessions
        ORDER BY created_at DESC
        LIMIT 1
        "#
    )
    .fetch_optional(pool)
    .await?;

    if let Some(record) = row {
        let parsed = serde_json::from_str::<MultiCaseAnalysis>(&record.analysis_json)?;
        Ok(Some(parsed))
    } else {
        Ok(None)
    }
}
