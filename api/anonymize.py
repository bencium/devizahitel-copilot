"""
Presidio PII Anonymization API for Vercel Serverless Functions

This endpoint detects and anonymizes PII in text using Microsoft Presidio.
Supports Hungarian-specific patterns plus standard international PII.
"""

from http.server import BaseHTTPRequestHandler
import json
from presidio_analyzer import AnalyzerEngine, PatternRecognizer, Pattern
from presidio_anonymizer import AnonymizerEngine
from presidio_anonymizer.entities import OperatorConfig


# Hungarian-specific recognizers
def create_hungarian_recognizers():
    """Create custom recognizers for Hungarian PII patterns."""
    recognizers = []

    # Hungarian Personal ID (személyi szám) - format: 1-234567-8901
    hungarian_personal_id = PatternRecognizer(
        supported_entity="HU_PERSONAL_ID",
        name="Hungarian Personal ID",
        patterns=[
            Pattern(
                name="hu_personal_id",
                regex=r"\b[1-8]\d{2}[01]\d[0-3]\d\d{4}\b",
                score=0.85
            )
        ],
        context=["személyi", "szám", "azonosító", "personal", "id"]
    )
    recognizers.append(hungarian_personal_id)

    # Hungarian Tax ID (adószám) - format: 12345678-1-23
    hungarian_tax_id = PatternRecognizer(
        supported_entity="HU_TAX_ID",
        name="Hungarian Tax ID",
        patterns=[
            Pattern(
                name="hu_tax_id",
                regex=r"\b\d{8}-\d-\d{2}\b",
                score=0.9
            )
        ],
        context=["adószám", "adóazonosító", "tax", "id"]
    )
    recognizers.append(hungarian_tax_id)

    # Hungarian Phone Numbers
    hungarian_phone = PatternRecognizer(
        supported_entity="HU_PHONE_NUMBER",
        name="Hungarian Phone Number",
        patterns=[
            Pattern(
                name="hu_phone_plus36",
                regex=r"\+36[\s\-]?(?:\d{1,2})[\s\-]?\d{3}[\s\-]?\d{3,4}",
                score=0.85
            ),
            Pattern(
                name="hu_phone_06",
                regex=r"06[\s\-]?(?:\d{1,2})[\s\-]?\d{3}[\s\-]?\d{3,4}",
                score=0.8
            )
        ],
        context=["telefon", "mobil", "phone", "tel", "hívjon"]
    )
    recognizers.append(hungarian_phone)

    # Hungarian Bank Account (IBAN and standard format)
    hungarian_bank_account = PatternRecognizer(
        supported_entity="HU_BANK_ACCOUNT",
        name="Hungarian Bank Account",
        patterns=[
            Pattern(
                name="hu_iban",
                regex=r"HU\d{2}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}",
                score=0.95
            ),
            Pattern(
                name="hu_bank_account_standard",
                regex=r"\b\d{8}-\d{8}(?:-\d{8})?\b",
                score=0.7
            )
        ],
        context=["bankszámla", "számlaszám", "iban", "account", "utalás"]
    )
    recognizers.append(hungarian_bank_account)

    # Hungarian Address pattern (ZIP + city + street)
    hungarian_address = PatternRecognizer(
        supported_entity="HU_ADDRESS",
        name="Hungarian Address",
        patterns=[
            Pattern(
                name="hu_address_full",
                regex=r"\b\d{4}\s+[A-ZÁÉÍÓÖŐÚÜŰa-záéíóöőúüű]+(?:\s+[A-ZÁÉÍÓÖŐÚÜŰa-záéíóöőúüű]+)*,?\s+(?:utca|út|tér|köz|körút|sugárút|fasor|rakpart|sétány|sor)\s*\d+[\/\-]?[A-Za-z]?",
                score=0.75
            )
        ],
        context=["cím", "lakcím", "address", "lakik", "székhelye"]
    )
    recognizers.append(hungarian_address)

    # Contract/Loan Number
    contract_number = PatternRecognizer(
        supported_entity="CONTRACT_NUMBER",
        name="Contract Number",
        patterns=[
            Pattern(
                name="contract_num_labeled",
                regex=r"(?:szerződésszám|hitelszám|contract|loan)[\s:]*([A-Z0-9\-\/]{5,20})",
                score=0.8
            )
        ],
        context=["szerződés", "hitel", "contract", "loan", "agreement"]
    )
    recognizers.append(contract_number)

    return recognizers


# Initialize engines (cached for performance)
_analyzer = None
_anonymizer = None


def get_analyzer():
    """Get or create the analyzer engine with Hungarian recognizers."""
    global _analyzer
    if _analyzer is None:
        _analyzer = AnalyzerEngine()
        # Add Hungarian recognizers
        for recognizer in create_hungarian_recognizers():
            _analyzer.registry.add_recognizer(recognizer)
    return _analyzer


def get_anonymizer():
    """Get or create the anonymizer engine."""
    global _anonymizer
    if _anonymizer is None:
        _anonymizer = AnonymizerEngine()
    return _anonymizer


def analyze_text(text: str, language: str = "en"):
    """
    Analyze text for PII entities.

    Args:
        text: The text to analyze
        language: Language code (default "en" for best NER support)

    Returns:
        List of detected entities with positions and types
    """
    analyzer = get_analyzer()

    # Analyze with all recognizers
    results = analyzer.analyze(
        text=text,
        language=language,
        entities=None,  # Detect all entity types
        return_decision_process=False
    )

    return results


def anonymize_text(text: str, language: str = "en", operator: str = "replace"):
    """
    Anonymize detected PII in text.

    Args:
        text: The text to anonymize
        language: Language code
        operator: Anonymization method ("replace", "redact", "hash", "mask")

    Returns:
        Anonymized text and list of detected entities
    """
    analyzer = get_analyzer()
    anonymizer = get_anonymizer()

    # Analyze text
    results = analyzer.analyze(
        text=text,
        language=language,
        entities=None
    )

    # Configure operators per entity type
    operators = {
        "PERSON": OperatorConfig("replace", {"new_value": "[NAME]"}),
        "EMAIL_ADDRESS": OperatorConfig("replace", {"new_value": "[EMAIL]"}),
        "PHONE_NUMBER": OperatorConfig("replace", {"new_value": "[PHONE]"}),
        "HU_PHONE_NUMBER": OperatorConfig("replace", {"new_value": "[PHONE]"}),
        "IBAN_CODE": OperatorConfig("replace", {"new_value": "[BANK_ACCOUNT]"}),
        "HU_BANK_ACCOUNT": OperatorConfig("replace", {"new_value": "[BANK_ACCOUNT]"}),
        "HU_PERSONAL_ID": OperatorConfig("replace", {"new_value": "[PERSONAL_ID]"}),
        "HU_TAX_ID": OperatorConfig("replace", {"new_value": "[TAX_ID]"}),
        "HU_ADDRESS": OperatorConfig("replace", {"new_value": "[ADDRESS]"}),
        "CONTRACT_NUMBER": OperatorConfig("replace", {"new_value": "[CONTRACT_NUMBER]"}),
        "LOCATION": OperatorConfig("replace", {"new_value": "[LOCATION]"}),
        "DATE_TIME": OperatorConfig("keep", {}),  # Keep dates for legal analysis
        "NRP": OperatorConfig("replace", {"new_value": "[ID_NUMBER]"}),
        "CREDIT_CARD": OperatorConfig("replace", {"new_value": "[CREDIT_CARD]"}),
    }

    # Anonymize
    anonymized = anonymizer.anonymize(
        text=text,
        analyzer_results=results,
        operators=operators
    )

    # Format entities for response
    entities = [
        {
            "type": r.entity_type,
            "start": r.start,
            "end": r.end,
            "score": r.score,
            "text": text[r.start:r.end]
        }
        for r in results
    ]

    return {
        "anonymized_text": anonymized.text,
        "entities": entities,
        "entity_count": len(entities)
    }


class handler(BaseHTTPRequestHandler):
    """Vercel serverless function handler."""

    def do_OPTIONS(self):
        """Handle CORS preflight requests."""
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_POST(self):
        """Handle POST requests for PII analysis/anonymization."""
        try:
            # Read request body
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length)
            data = json.loads(body.decode('utf-8'))

            text = data.get('text', '')
            action = data.get('action', 'anonymize')  # "analyze" or "anonymize"
            language = data.get('language', 'en')

            if not text:
                self.send_error_response(400, "Missing 'text' field")
                return

            if action == 'analyze':
                # Just detect PII without anonymizing
                results = analyze_text(text, language)
                entities = [
                    {
                        "type": r.entity_type,
                        "start": r.start,
                        "end": r.end,
                        "score": r.score,
                        "text": text[r.start:r.end]
                    }
                    for r in results
                ]
                response = {
                    "entities": entities,
                    "entity_count": len(entities)
                }
            else:
                # Anonymize text
                response = anonymize_text(text, language)

            self.send_json_response(200, response)

        except json.JSONDecodeError:
            self.send_error_response(400, "Invalid JSON")
        except Exception as e:
            self.send_error_response(500, str(e))

    def send_json_response(self, status_code: int, data: dict):
        """Send JSON response with CORS headers."""
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))

    def send_error_response(self, status_code: int, message: str):
        """Send error response."""
        self.send_json_response(status_code, {"error": message})
