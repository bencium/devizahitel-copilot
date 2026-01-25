//! Damage calculation module for FX mortgage cases
//! Calculates overpayment, restitution amounts based on CJEU precedents

use wasm_bindgen::prelude::*;
use serde::{Deserialize, Serialize};
use super::exchange_rates::get_signing_rate;

/// Result of damage calculation - returned to JavaScript
#[derive(Serialize, Deserialize, Debug)]
pub struct DamageBreakdown {
    /// Original loan amount in foreign currency
    pub loan_amount_fx: f64,
    /// Currency code (CHF, EUR, etc.)
    pub currency: String,
    /// Exchange rate at contract signing
    pub rate_at_signing: f64,
    /// Original loan value in HUF at signing
    pub original_huf: f64,
    /// Total amount actually paid in HUF
    pub total_paid_huf: f64,
    /// Fair payment (as if HUF loan) - what should have been paid
    pub fair_total_huf: f64,
    /// Overpayment amount
    pub overpayment: f64,
    /// Estimated interest on overpayment (5% annual)
    pub interest_on_overpayment: f64,
    /// Total estimated damages (overpayment + interest)
    pub total_damages: f64,
    /// Case strength assessment
    pub case_strength: String,
    /// Explanation in Hungarian
    pub explanation_hu: String,
    /// Explanation in English
    pub explanation_en: String,
    /// Calculation method used
    pub calculation_method: String,
    /// Warning about estimate nature
    pub disclaimer: String,
}

/// Calculate annuity payment for a loan
fn calculate_annuity(principal: f64, annual_rate: f64, term_months: i32) -> f64 {
    let monthly_rate = annual_rate / 12.0;
    if monthly_rate == 0.0 {
        return principal / term_months as f64;
    }
    let n = term_months as f64;
    principal * (monthly_rate * (1.0 + monthly_rate).powf(n)) / ((1.0 + monthly_rate).powf(n) - 1.0)
}

/// Calculate total interest on overpayment over time
fn calculate_overpayment_interest(overpayment: f64, years: f64) -> f64 {
    // 5% annual compound interest (Hungarian legal interest rate baseline)
    let rate: f64 = 0.05;
    overpayment * ((1.0_f64 + rate).powf(years) - 1.0)
}

/// Assess case strength based on FX risk disclosure quality
fn assess_case_strength(fx_disclosure: &str, overpayment_ratio: f64) -> String {
    let disclosure_lower = fx_disclosure.to_lowercase();

    let disclosure_score = if disclosure_lower.contains("none") || disclosure_lower.contains("nincs") {
        0
    } else if disclosure_lower.contains("poor") || disclosure_lower.contains("gyenge") {
        1
    } else if disclosure_lower.contains("adequate") || disclosure_lower.contains("megfelelő") {
        2
    } else if disclosure_lower.contains("good") || disclosure_lower.contains("jó") {
        3
    } else {
        1 // Default to poor if unknown
    };

    let overpayment_score = if overpayment_ratio > 0.5 {
        3 // Over 50% overpayment = very strong
    } else if overpayment_ratio > 0.3 {
        2 // 30-50% = strong
    } else if overpayment_ratio > 0.15 {
        1 // 15-30% = moderate
    } else {
        0 // Under 15% = weak
    };

    let total_score = disclosure_score + overpayment_score;

    match total_score {
        0..=1 => "weak".to_string(),
        2..=3 => "moderate".to_string(),
        4..=5 => "strong".to_string(),
        _ => "very_strong".to_string(),
    }
}

/// Main damage calculation function - exported to JavaScript
#[wasm_bindgen]
pub fn calculate_damages(
    loan_amount_fx: f64,
    currency: &str,
    contract_date: &str,
    total_paid_huf: f64,
    interest_rate: f64,
    term_years: i32,
    fx_disclosure_quality: &str,
) -> JsValue {
    let term_months = term_years * 12;

    // Get exchange rate at contract signing
    let rate_at_signing = get_signing_rate(currency, contract_date);

    // Calculate original loan value in HUF
    let original_huf = loan_amount_fx * rate_at_signing;

    // Calculate fair total payment (as if it was a HUF loan)
    let monthly_payment = calculate_annuity(original_huf, interest_rate, term_months);
    let fair_total_huf = monthly_payment * term_months as f64;

    // Calculate overpayment
    let overpayment = (total_paid_huf - fair_total_huf).max(0.0);

    // Calculate interest on overpayment
    let years_since_start = 2025.0 - contract_date.split('-').next()
        .and_then(|y| y.parse::<f64>().ok())
        .unwrap_or(2007.0);
    let interest_on_overpayment = calculate_overpayment_interest(overpayment, years_since_start);

    // Total damages
    let total_damages = overpayment + interest_on_overpayment;

    // Assess case strength
    let overpayment_ratio = overpayment / total_paid_huf;
    let case_strength = assess_case_strength(fx_disclosure_quality, overpayment_ratio);

    // Generate explanations (Rust doesn't support {:,.0} so we use {:.0})
    let explanation_hu = format!(
        "Eredeti hitel: {:.0} {} @ {:.0} Ft/{} = {:.0} Ft\n\
         Fizetett összesen: {:.0} Ft\n\
         Méltányos törlesztés (fix Ft alapon): {:.0} Ft\n\
         Túlfizetés: {:.0} Ft\n\
         Kamatok ({:.0} év, 5%): {:.0} Ft\n\
         Becsült kártérítés: {:.0} Ft",
        loan_amount_fx, currency, rate_at_signing, currency, original_huf,
        total_paid_huf,
        fair_total_huf,
        overpayment,
        years_since_start, interest_on_overpayment,
        total_damages
    );

    let explanation_en = format!(
        "Original loan: {:.0} {} @ {:.0} HUF/{} = {:.0} HUF\n\
         Total paid: {:.0} HUF\n\
         Fair payment (fixed HUF basis): {:.0} HUF\n\
         Overpayment: {:.0} HUF\n\
         Interest ({:.0} years, 5%): {:.0} HUF\n\
         Estimated damages: {:.0} HUF",
        loan_amount_fx, currency, rate_at_signing, currency, original_huf,
        total_paid_huf,
        fair_total_huf,
        overpayment,
        years_since_start, interest_on_overpayment,
        total_damages
    );

    let result = DamageBreakdown {
        loan_amount_fx,
        currency: currency.to_string(),
        rate_at_signing,
        original_huf,
        total_paid_huf,
        fair_total_huf,
        overpayment,
        interest_on_overpayment,
        total_damages,
        case_strength,
        explanation_hu,
        explanation_en,
        calculation_method: "MNB_RESTITUTION_2015".to_string(),
        disclaimer: "Ez becslés. Pontos számításhoz ügyvéd szükséges. / This is an estimate. Consult a lawyer for accurate calculation.".to_string(),
    };

    serde_wasm_bindgen::to_value(&result).unwrap_or(JsValue::NULL)
}

/// Simplified calculation for quick estimates
#[wasm_bindgen]
pub fn quick_estimate(
    loan_amount_fx: f64,
    currency: &str,
    total_paid_huf: f64,
) -> JsValue {
    // Use default values for quick estimate
    calculate_damages(
        loan_amount_fx,
        currency,
        "2007-06-15", // Default peak FX lending date
        total_paid_huf,
        0.045, // Typical 4.5% interest rate
        20,    // Typical 20 year term
        "poor" // Assume poor disclosure (common case)
    )
}

/// Calculate range of possible damages (low/mid/high)
#[wasm_bindgen]
pub fn calculate_damage_range(
    loan_amount_fx: f64,
    currency: &str,
    contract_date: &str,
    total_paid_huf: f64,
) -> JsValue {
    #[derive(Serialize)]
    struct DamageRange {
        low: f64,
        mid: f64,
        high: f64,
        low_label: String,
        mid_label: String,
        high_label: String,
    }

    // Conservative estimate (shorter term, higher rate)
    let low_calc = calculate_damages(
        loan_amount_fx, currency, contract_date, total_paid_huf,
        0.06, 25, "adequate"
    );

    // Mid estimate (typical values)
    let mid_calc = calculate_damages(
        loan_amount_fx, currency, contract_date, total_paid_huf,
        0.045, 20, "poor"
    );

    // Optimistic estimate (shorter term, lower rate, bad disclosure)
    let high_calc = calculate_damages(
        loan_amount_fx, currency, contract_date, total_paid_huf,
        0.035, 15, "none"
    );

    // Extract total damages from each calculation
    let low: DamageBreakdown = serde_wasm_bindgen::from_value(low_calc).unwrap_or(DamageBreakdown {
        loan_amount_fx: 0.0, currency: String::new(), rate_at_signing: 0.0,
        original_huf: 0.0, total_paid_huf: 0.0, fair_total_huf: 0.0,
        overpayment: 0.0, interest_on_overpayment: 0.0, total_damages: 0.0,
        case_strength: String::new(), explanation_hu: String::new(),
        explanation_en: String::new(), calculation_method: String::new(),
        disclaimer: String::new(),
    });

    let mid: DamageBreakdown = serde_wasm_bindgen::from_value(mid_calc).unwrap_or(DamageBreakdown {
        loan_amount_fx: 0.0, currency: String::new(), rate_at_signing: 0.0,
        original_huf: 0.0, total_paid_huf: 0.0, fair_total_huf: 0.0,
        overpayment: 0.0, interest_on_overpayment: 0.0, total_damages: 0.0,
        case_strength: String::new(), explanation_hu: String::new(),
        explanation_en: String::new(), calculation_method: String::new(),
        disclaimer: String::new(),
    });

    let high: DamageBreakdown = serde_wasm_bindgen::from_value(high_calc).unwrap_or(DamageBreakdown {
        loan_amount_fx: 0.0, currency: String::new(), rate_at_signing: 0.0,
        original_huf: 0.0, total_paid_huf: 0.0, fair_total_huf: 0.0,
        overpayment: 0.0, interest_on_overpayment: 0.0, total_damages: 0.0,
        case_strength: String::new(), explanation_hu: String::new(),
        explanation_en: String::new(), calculation_method: String::new(),
        disclaimer: String::new(),
    });

    let range = DamageRange {
        low: low.total_damages,
        mid: mid.total_damages,
        high: high.total_damages,
        low_label: "Konzervatív becslés / Conservative".to_string(),
        mid_label: "Tipikus eset / Typical case".to_string(),
        high_label: "Optimista becslés / Optimistic".to_string(),
    };

    serde_wasm_bindgen::to_value(&range).unwrap_or(JsValue::NULL)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_annuity_calculation() {
        // 10M HUF loan, 5% annual rate, 20 years
        let monthly = calculate_annuity(10_000_000.0, 0.05, 240);
        // Expected ~66,000 HUF/month
        assert!(monthly > 65_000.0 && monthly < 67_000.0);
    }

    #[test]
    fn test_case_strength_assessment() {
        assert_eq!(assess_case_strength("none", 0.6), "very_strong");
        assert_eq!(assess_case_strength("poor", 0.35), "strong");
        assert_eq!(assess_case_strength("good", 0.1), "weak");
    }
}
