# 📚 Legal Precedents Database

This folder contains the **source data** for the Hungarian FX Mortgage Legal Research System's precedent matching engine.

## 📄 Data Files

### Core Precedents
- **`foreign_currency_mortgage_cases.csv`** - CJEU landmark cases
  - C-630/23, C-186/16, C-520/21, C-705/21, etc.
  - Currency risk disclosure requirements
  - Contract invalidation standards

- **`national_responses_fx_mortgages.csv`** - National court decisions
  - Hungarian Kúria rulings
  - National implementation of EU law
  - Local court precedents

### Analysis Documents
- **`hungary-expert.md`** - Hungarian legal framework analysis
- **`Foreign Currency Mortgage Crisis.md`** - Comprehensive background
- **`Legal Position on Bank Exit.md`** - Regulatory analysis

## 🔄 System Integration

### How Precedents Are Used
1. **Data Loading**: CSV files → Database import
2. **API Access**: `/api/cases` endpoint serves precedents
3. **Real-time Matching**: AI matches case facts to precedents
4. **Similarity Scoring**: Relevance percentages (0-100%)
5. **Legal Strategy**: Recommendations based on strongest precedents

### Precedent Categories
- **FX Risk Disclosure** (C-186/16, C-630/23)
- **Contract Invalidation** (C-520/21, C-705/21)
- **Transparency Requirements** (C-51/17, C-118/17)
- **Broker Liability** (National cases)
- **Exchange Rate Manipulation** (C-26/13)

## 🎯 Usage in Legal Analysis

### Case Strength Assessment
- **Very Strong (90-100%)**: Direct CJEU precedent match
- **Strong (80-89%)**: Similar facts, same legal principle
- **Moderate (60-79%)**: Related legal issue, different context
- **Weak (0-59%)**: Tangential relevance

### Recovery Calculations
Precedents inform damage calculations:
- **Primary Restitution**: Based on C-520/21 (full overpayment recovery)
- **Interest Calculations**: CJEU compound interest standards
- **Additional Damages**: National court award patterns

## 🔧 Database Operations

### Refresh Precedents
The web interface "Refresh Precedents Database" button:
1. Calls `/api/cases` endpoint
2. Loads latest precedent data
3. Shows significance scores
4. Updates real-time matching engine

### Adding New Precedents
To add new cases:
1. Update CSV files with new case data
2. Restart system to reload database
3. New precedents appear in API responses
4. Automatic integration with matching engine

---

*Last updated: 2024-08-17*  
*Source: Court of Justice of the European Union, National Supreme Courts*