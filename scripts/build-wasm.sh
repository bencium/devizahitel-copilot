#!/bin/bash
# Build script for devizahitel-copilot WASM module
# Compiles Rust analysis engine to WebAssembly for browser use

set -e

echo "==================================="
echo "Building devizahitel-copilot WASM"
echo "==================================="

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check for wasm-pack
if ! command -v wasm-pack &> /dev/null; then
    echo -e "${YELLOW}wasm-pack not found. Installing...${NC}"
    cargo install wasm-pack
fi

# Change to WASM module directory
cd "$(dirname "$0")/../src/wasm"

# Build WASM module
echo -e "${YELLOW}Building WASM module...${NC}"
wasm-pack build --target web --out-dir ../../dist/pkg

# Copy static files
echo -e "${YELLOW}Copying static files...${NC}"
cd ../..
mkdir -p dist/css dist/assets

# Use browser-only HTML file
cp static/index-browser.html dist/index.html
cp -r static/css/* dist/css/ 2>/dev/null || true

# Create precedents.json from embedded data
echo -e "${YELLOW}Creating precedents data...${NC}"
cat > dist/assets/precedents.json << 'EOF'
{
  "precedents": [
    {
      "case_number": "C-630/23",
      "case_name": "ZH, KN v AxFina Hungary",
      "court": "Court of Justice of the European Union",
      "date": "2025-04-15",
      "key_ruling": "Inadequate FX risk disclosure can void entire contracts. Banks must provide concrete scenarios showing potential payment increases.",
      "significance_score": 0.95,
      "url": "https://curia.europa.eu/juris/liste.jsf?num=C-630/23"
    },
    {
      "case_number": "C-186/16",
      "case_name": "Andriciuc v Banca Românească",
      "court": "Court of Justice of the European Union",
      "date": "2017-09-20",
      "key_ruling": "Transparency requires that consumers understand economic consequences of FX-linked contracts before signing.",
      "significance_score": 0.90,
      "url": "https://curia.europa.eu/juris/liste.jsf?num=C-186/16"
    },
    {
      "case_number": "C-26/13",
      "case_name": "Kásler v OTP Bank",
      "court": "Court of Justice of the European Union",
      "date": "2014-04-30",
      "key_ruling": "Core contract terms exempt from unfairness assessment only if expressed in plain intelligible language.",
      "significance_score": 0.85,
      "url": "https://curia.europa.eu/juris/liste.jsf?num=C-26/13"
    },
    {
      "case_number": "C-520/21",
      "case_name": "Szcześniak v Bank M.",
      "court": "Court of Justice of the European Union",
      "date": "2023-06-15",
      "key_ruling": "Bank cannot claim compensation for use of capital after contract declared invalid due to unfair terms.",
      "significance_score": 0.88,
      "url": "https://curia.europa.eu/juris/liste.jsf?num=C-520/21"
    },
    {
      "case_number": "C-705/21",
      "case_name": "MJ v AxFina Hungary",
      "court": "Court of Justice of the European Union",
      "date": "2023-07-13",
      "key_ruling": "Full restitution required when contract invalidated. Consumer entitled to return of all amounts paid.",
      "significance_score": 0.87,
      "url": "https://curia.europa.eu/juris/liste.jsf?num=C-705/21"
    },
    {
      "case_number": "10/2025",
      "case_name": "Kúria Uniformity Decision",
      "court": "Hungarian Supreme Court (Kúria)",
      "date": "2025-07-01",
      "key_ruling": "Hungarian courts must apply CJEU C-630/23 principles. Inadequate FX disclosure voids conversion clause.",
      "significance_score": 0.92,
      "url": "https://kuria-birosag.hu/hu/joghat/102025-szamu-pje-hatarozat"
    }
  ]
}
EOF

echo -e "${GREEN}==================================="
echo "Build complete!"
echo "==================================="
echo ""
echo "Output in: dist/"
echo "  - dist/index.html"
echo "  - dist/pkg/devizahitel_wasm.js"
echo "  - dist/pkg/devizahitel_wasm_bg.wasm"
echo "  - dist/assets/precedents.json"
echo ""
echo "To test locally:"
echo "  cd dist && python3 -m http.server 8080"
echo ""
echo "To deploy:"
echo "  Upload dist/ folder to GitHub Pages, Netlify, or Cloudflare Pages"
echo "===================================${NC}"
