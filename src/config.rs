use serde::Deserialize;
use std::{env, fs};

#[derive(Debug, Deserialize, Clone, Default)]
#[serde(default)]
pub struct AppConfig {
    pub matching: MatchingConfig,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(default)]
pub struct MatchingConfig {
    pub semantic_weights: SemanticWeights,
    pub precedent_strength: PrecedentStrengthConfig,
    pub criticality: CriticalityConfig,
    pub keyword_bonus: KeywordBonusConfig,
    pub similarity_explanation: SimilarityExplanationConfig,
}

impl Default for MatchingConfig {
    fn default() -> Self {
        Self {
            semantic_weights: SemanticWeights::default(),
            precedent_strength: PrecedentStrengthConfig::default(),
            criticality: CriticalityConfig::default(),
            keyword_bonus: KeywordBonusConfig::default(),
            similarity_explanation: SimilarityExplanationConfig::default(),
        }
    }
}

#[derive(Debug, Deserialize, Clone)]
#[serde(default)]
pub struct SemanticWeights {
    pub fx_keyword: f32,
    pub transparency_keyword: f32,
    pub legal_keyword: f32,
}

impl Default for SemanticWeights {
    fn default() -> Self {
        Self {
            fx_keyword: 0.15,
            transparency_keyword: 0.2,
            legal_keyword: 0.1,
        }
    }
}

#[derive(Debug, Deserialize, Clone)]
#[serde(default)]
pub struct PrecedentStrengthConfig {
    pub base: f32,
    pub recent_years: i32,
    pub mid_years: i32,
    pub older_years: i32,
    pub bonus_recent: f32,
    pub bonus_mid: f32,
    pub bonus_old: f32,
    pub bonus_cjeu: f32,
    pub bonus_national: f32,
    pub citation_high_threshold: i32,
    pub citation_mid_threshold: i32,
    pub citation_low_threshold: i32,
    pub citation_bonus_high: f32,
    pub citation_bonus_mid: f32,
    pub citation_bonus_low: f32,
}

impl Default for PrecedentStrengthConfig {
    fn default() -> Self {
        Self {
            base: 0.5,
            recent_years: 2,
            mid_years: 5,
            older_years: 10,
            bonus_recent: 0.3,
            bonus_mid: 0.2,
            bonus_old: 0.1,
            bonus_cjeu: 0.4,
            bonus_national: 0.2,
            citation_high_threshold: 100,
            citation_mid_threshold: 50,
            citation_low_threshold: 10,
            citation_bonus_high: 0.2,
            citation_bonus_mid: 0.1,
            citation_bonus_low: 0.05,
        }
    }
}

#[derive(Debug, Deserialize, Clone)]
#[serde(default)]
pub struct CriticalityConfig {
    pub base: f32,
    pub fx_base: f32,
    pub fx_no_warning_bonus: f32,
    pub transparency_no_inform: f32,
    pub unilateral_bonus: f32,
    pub bank_discretion_bonus: f32,
}

impl Default for CriticalityConfig {
    fn default() -> Self {
        Self {
            base: 0.3,
            fx_base: 0.8,
            fx_no_warning_bonus: 0.2,
            transparency_no_inform: 0.9,
            unilateral_bonus: 0.3,
            bank_discretion_bonus: 0.2,
        }
    }
}

#[derive(Debug, Deserialize, Clone)]
#[serde(default)]
pub struct KeywordBonusConfig {
    pub fx: f32,
    pub legal: f32,
    pub transparency: f32,
    pub cap: f32,
}

impl Default for KeywordBonusConfig {
    fn default() -> Self {
        Self {
            fx: 0.1,
            legal: 0.05,
            transparency: 0.08,
            cap: 0.5,
        }
    }
}

#[derive(Debug, Deserialize, Clone)]
#[serde(default)]
pub struct SimilarityExplanationConfig {
    pub excellent: f32,
    pub good: f32,
    pub moderate: f32,
    pub weak: f32,
}

impl Default for SimilarityExplanationConfig {
    fn default() -> Self {
        Self {
            excellent: 0.8,
            good: 0.6,
            moderate: 0.4,
            weak: 0.2,
        }
    }
}

pub fn load_matching_config() -> MatchingConfig {
    let config_path = env::var("CONFIG_PATH").unwrap_or_else(|_| "config.toml".to_string());
    match fs::read_to_string(&config_path) {
        Ok(contents) => toml::from_str::<AppConfig>(&contents)
            .map(|cfg| cfg.matching)
            .unwrap_or_default(),
        Err(_) => MatchingConfig::default(),
    }
}
