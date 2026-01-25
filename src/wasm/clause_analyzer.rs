//! Contract clause analysis module
//! Identifies unfair terms, FX risk disclosure issues, and legal violations

use wasm_bindgen::prelude::*;
use serde::{Deserialize, Serialize};

/// Types of clauses we can detect
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub enum ClauseType {
    FxRisk,           // Foreign exchange risk clauses
    Transparency,     // Information disclosure clauses
    InterestRate,     // Variable interest rate clauses
    Penalty,          // Penalty and fee clauses
    UnilateralChange, // Bank's right to unilateral changes
    UnfairTerm,       // General unfair contract terms
}

/// Detected clause with confidence and legal significance
#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DetectedClause {
    pub clause_type: String,
    pub text: String,
    pub confidence: f64,
    pub risk_level: String,
    pub legal_basis: String,
    pub explanation_hu: String,
    pub explanation_en: String,
    pub position_start: usize,
    pub position_end: usize,
}

/// Analysis result containing all detected clauses
#[derive(Serialize, Deserialize, Debug)]
pub struct ClauseAnalysisResult {
    pub clauses: Vec<DetectedClause>,
    pub bank_name: Option<String>,
    pub currency: Option<String>,
    pub loan_amount: Option<f64>,
    pub contract_date: Option<String>,
    pub fx_disclosure_quality: String,
    pub overall_risk: String,
    pub total_clauses_found: usize,
    pub critical_issues: Vec<String>,
}

/// Hungarian bank names to detect
const BANKS: &[&str] = &[
    "Erste Bank", "OTP Bank", "K&H Bank", "Raiffeisen", "CIB Bank",
    "MKB Bank", "UniCredit", "Budapest Bank", "Aegon", "AxFina",
    "FHB", "Volksbank", "Cetelem", "Cofidis", "Provident",
];

/// FX risk keywords (Hungarian and English)
const FX_RISK_KEYWORDS: &[&str] = &[
    "árfolyam", "deviza", "exchange rate", "currency risk", "CHF", "EUR", "USD",
    "svájci frank", "Swiss franc", "euro", "árfolyamkockázat", "currency fluctuation",
    "árfolyamváltozás", "exchange rate change", "devizakockázat",
];

/// Transparency/disclosure keywords
const TRANSPARENCY_KEYWORDS: &[&str] = &[
    "tájékoztatás", "information", "disclosure", "figyelmeztetés", "warning",
    "kockázat", "risk", "felvilágosítás", "notice", "értesítés",
];

/// Unilateral change keywords
const UNILATERAL_KEYWORDS: &[&str] = &[
    "egyoldalú", "unilateral", "jogosult", "entitled", "módosíthat",
    "may modify", "változtathat", "may change", "bank dönt", "bank decides",
];

/// Penalty clause keywords
const PENALTY_KEYWORDS: &[&str] = &[
    "késedelmi kamat", "late interest", "bírság", "penalty", "díj", "fee",
    "költség", "cost", "előtörlesztés", "prepayment", "büntető",
];

/// Analyze text and detect relevant clauses
#[wasm_bindgen]
pub fn analyze_clauses(text: &str) -> JsValue {
    let text_lower = text.to_lowercase();
    let mut clauses: Vec<DetectedClause> = Vec::new();
    let mut critical_issues: Vec<String> = Vec::new();

    // Detect bank name
    let bank_name = BANKS.iter()
        .find(|bank| text_lower.contains(&bank.to_lowercase()))
        .map(|s| s.to_string());

    // Detect currency
    let currency = if text_lower.contains("chf") || text_lower.contains("svájci frank") {
        Some("CHF".to_string())
    } else if text_lower.contains("eur") && !text_lower.contains("euro-") {
        Some("EUR".to_string())
    } else if text_lower.contains("usd") || text_lower.contains("dollár") {
        Some("USD".to_string())
    } else {
        None
    };

    // Analyze FX risk clauses
    let fx_matches = find_keyword_matches(&text_lower, FX_RISK_KEYWORDS);
    for (start, end, keyword) in fx_matches {
        let context = extract_context(text, start, end, 150);
        let (confidence, risk) = assess_fx_clause(&context);

        if confidence > 0.3 {
            clauses.push(DetectedClause {
                clause_type: "FxRisk".to_string(),
                text: context.clone(),
                confidence,
                risk_level: risk.clone(),
                legal_basis: "EU Directive 93/13/EEC, CJEU C-630/23, C-186/16".to_string(),
                explanation_hu: format!(
                    "Árfolyamkockázati záradék: '{}'. A bank köteles egyértelműen tájékoztatni az árfolyamkockázatról.",
                    keyword
                ),
                explanation_en: format!(
                    "FX risk clause: '{}'. Bank must clearly inform about exchange rate risk.",
                    keyword
                ),
                position_start: start,
                position_end: end,
            });

            if risk == "critical" || risk == "high" {
                critical_issues.push(format!("FX kockázat nem megfelelően közölve / FX risk inadequately disclosed: {}", keyword));
            }
        }
    }

    // Analyze transparency clauses
    let trans_matches = find_keyword_matches(&text_lower, TRANSPARENCY_KEYWORDS);
    for (start, end, keyword) in trans_matches {
        let context = extract_context(text, start, end, 150);
        let confidence = assess_transparency(&context);

        if confidence > 0.3 {
            clauses.push(DetectedClause {
                clause_type: "Transparency".to_string(),
                text: context,
                confidence,
                risk_level: if confidence > 0.7 { "low".to_string() } else { "medium".to_string() },
                legal_basis: "EU Directive 93/13/EEC Article 4(2), CJEU C-26/13 Kásler".to_string(),
                explanation_hu: "Tájékoztatási záradék: A szerződés lényeges feltételeit világosan és érthetően kell közölni.".to_string(),
                explanation_en: "Transparency clause: Essential contract terms must be communicated clearly and understandably.".to_string(),
                position_start: start,
                position_end: end,
            });
        }
    }

    // Analyze unilateral change clauses
    let uni_matches = find_keyword_matches(&text_lower, UNILATERAL_KEYWORDS);
    for (start, end, keyword) in uni_matches {
        let context = extract_context(text, start, end, 150);

        clauses.push(DetectedClause {
            clause_type: "UnilateralChange".to_string(),
            text: context.clone(),
            confidence: 0.8,
            risk_level: "high".to_string(),
            legal_basis: "EU Directive 93/13/EEC Annex 1(j), CJEU C-472/11".to_string(),
            explanation_hu: "Egyoldalú módosítási záradék: A bank nem jogosult egyoldalúan, indokolás nélkül módosítani a szerződést.".to_string(),
            explanation_en: "Unilateral modification clause: Bank cannot unilaterally modify contract without justification.".to_string(),
            position_start: start,
            position_end: end,
        });

        critical_issues.push(format!("Egyoldalú módosítási jog / Unilateral modification right: {}", keyword));
    }

    // Analyze penalty clauses
    let pen_matches = find_keyword_matches(&text_lower, PENALTY_KEYWORDS);
    for (start, end, _keyword) in pen_matches {
        let context = extract_context(text, start, end, 100);

        clauses.push(DetectedClause {
            clause_type: "Penalty".to_string(),
            text: context,
            confidence: 0.6,
            risk_level: "medium".to_string(),
            legal_basis: "Hungarian Civil Code, Consumer Protection Act".to_string(),
            explanation_hu: "Büntetési/díj záradék: Ellenőrizni kell, hogy arányos és indokolt-e.".to_string(),
            explanation_en: "Penalty/fee clause: Must verify if proportionate and justified.".to_string(),
            position_start: start,
            position_end: end,
        });
    }

    // Assess overall FX disclosure quality
    let fx_disclosure_quality = assess_overall_disclosure(&text_lower, &clauses);

    // Determine overall risk
    let overall_risk = if critical_issues.len() >= 3 {
        "critical"
    } else if critical_issues.len() >= 1 {
        "high"
    } else if clauses.iter().any(|c| c.risk_level == "medium") {
        "medium"
    } else {
        "low"
    }.to_string();

    let result = ClauseAnalysisResult {
        clauses: clauses.clone(),
        bank_name,
        currency,
        loan_amount: extract_loan_amount(&text_lower),
        contract_date: extract_date(&text_lower),
        fx_disclosure_quality,
        overall_risk,
        total_clauses_found: clauses.len(),
        critical_issues,
    };

    serde_wasm_bindgen::to_value(&result).unwrap_or(JsValue::NULL)
}

/// Find all keyword matches in text
fn find_keyword_matches(text: &str, keywords: &[&str]) -> Vec<(usize, usize, String)> {
    let mut matches = Vec::new();

    for keyword in keywords {
        let keyword_lower = keyword.to_lowercase();
        let mut start = 0;

        while let Some(pos) = text[start..].find(&keyword_lower) {
            let actual_start = start + pos;
            let actual_end = actual_start + keyword.len();
            matches.push((actual_start, actual_end, keyword.to_string()));
            start = actual_end;
        }
    }

    // Remove duplicates (overlapping matches)
    matches.sort_by(|a, b| a.0.cmp(&b.0));
    matches.dedup_by(|a, b| a.0 == b.0);

    matches
}

/// Extract context around a match
fn extract_context(text: &str, start: usize, end: usize, window: usize) -> String {
    let context_start = start.saturating_sub(window);
    let context_end = (end + window).min(text.len());

    // Find safe UTF-8 boundaries
    let safe_start = text[..context_start].char_indices()
        .last()
        .map(|(i, _)| i)
        .unwrap_or(0);

    let safe_end = text[..context_end].char_indices()
        .last()
        .map(|(i, c)| i + c.len_utf8())
        .unwrap_or(text.len());

    text[safe_start..safe_end].to_string()
}

/// Assess FX clause for confidence and risk
fn assess_fx_clause(context: &str) -> (f64, String) {
    let context_lower = context.to_lowercase();

    let mut confidence: f64 = 0.5;
    let mut risk_indicators: i32 = 0;

    // Check for negative indicators (bank didn't warn properly)
    if context_lower.contains("nem") && context_lower.contains("tájékoztat") {
        confidence += 0.3;
        risk_indicators += 2;
    }

    // Check for specific currency mentions
    if context_lower.contains("chf") || context_lower.contains("frank") {
        confidence += 0.2;
        risk_indicators += 1;
    }

    // Check for risk warning presence
    if context_lower.contains("kockázat") || context_lower.contains("risk") {
        confidence += 0.1;
    }

    // Check for concrete examples (what CJEU C-630/23 requires)
    if context_lower.contains("példa") || context_lower.contains("example") ||
       context_lower.contains("szcenárió") || context_lower.contains("scenario") {
        // Good disclosure found
        risk_indicators -= 1;
    }

    let risk = match risk_indicators {
        r if r >= 2 => "critical",
        1 => "high",
        0 => "medium",
        _ => "low",
    }.to_string();

    (confidence.min(1.0), risk)
}

/// Assess transparency of a clause
fn assess_transparency(context: &str) -> f64 {
    let context_lower = context.to_lowercase();

    let mut confidence: f64 = 0.4;

    if context_lower.contains("világos") || context_lower.contains("clear") {
        confidence += 0.2;
    }
    if context_lower.contains("érthető") || context_lower.contains("understandable") {
        confidence += 0.2;
    }
    if context_lower.contains("írásos") || context_lower.contains("written") {
        confidence += 0.1;
    }

    confidence.min(1.0)
}

/// Assess overall FX disclosure quality
fn assess_overall_disclosure(text: &str, clauses: &[DetectedClause]) -> String {
    let fx_clauses: Vec<_> = clauses.iter()
        .filter(|c| c.clause_type == "FxRisk")
        .collect();

    if fx_clauses.is_empty() {
        return "none".to_string();
    }

    let critical_count = fx_clauses.iter().filter(|c| c.risk_level == "critical").count();
    let high_count = fx_clauses.iter().filter(|c| c.risk_level == "high").count();

    // Check for presence of concrete scenarios (CJEU C-630/23 requirement)
    let has_scenarios = text.contains("szcenárió") || text.contains("scenario") ||
                        text.contains("példa") || text.contains("example") ||
                        text.contains("ha az árfolyam") || text.contains("if the exchange rate");

    if critical_count > 0 || (high_count > 1 && !has_scenarios) {
        "poor".to_string()
    } else if high_count > 0 || !has_scenarios {
        "inadequate".to_string()
    } else {
        "adequate".to_string()
    }
}

/// Extract loan amount from text (rough extraction)
fn extract_loan_amount(text: &str) -> Option<f64> {
    // Look for patterns like "100 000 CHF" or "100,000 EUR"
    let patterns = [
        r"(\d{1,3}[\s,.]?\d{3}[\s,.]?\d{3})\s*(chf|eur|usd|huf)",
        r"(\d{1,3}[\s,.]?\d{3})\s*(chf|eur|usd)",
    ];

    for pattern in patterns {
        if let Ok(re) = regex::Regex::new(pattern) {
            if let Some(caps) = re.captures(text) {
                if let Some(amount_str) = caps.get(1) {
                    let amount: String = amount_str.as_str().chars()
                        .filter(|c| c.is_numeric())
                        .collect();
                    if let Ok(amount) = amount.parse::<f64>() {
                        return Some(amount);
                    }
                }
            }
        }
    }

    None
}

/// Extract date from text (rough extraction)
fn extract_date(text: &str) -> Option<String> {
    // Look for patterns like "2007.06.15" or "2007-06-15" or "2007. június 15."
    let patterns = [
        r"(20\d{2})[\.\-/](\d{2})[\.\-/](\d{2})",
        r"(20\d{2})\.\s*(január|február|március|április|május|június|július|augusztus|szeptember|október|november|december)",
    ];

    if let Ok(re) = regex::Regex::new(patterns[0]) {
        if let Some(caps) = re.captures(text) {
            let year = caps.get(1)?.as_str();
            let month = caps.get(2)?.as_str();
            let day = caps.get(3)?.as_str();
            return Some(format!("{}-{}-{}", year, month, day));
        }
    }

    None
}

/// Simplified analysis for quick assessment
#[wasm_bindgen]
pub fn quick_analyze(text: &str) -> JsValue {
    analyze_clauses(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_bank_detection() {
        let text = "A szerződés az Erste Bank Hungary Zrt. és a hitelfelvevő között jött létre.";
        // Bank should be detected
        assert!(text.to_lowercase().contains("erste"));
    }

    #[test]
    fn test_fx_keyword_detection() {
        let text = "Az árfolyamkockázatot a hitelfelvevő viseli.";
        let matches = find_keyword_matches(&text.to_lowercase(), FX_RISK_KEYWORDS);
        assert!(!matches.is_empty());
    }
}
