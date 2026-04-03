#!/bin/bash
# scripts/generate-assets.sh
# Generate Nano Banana assets for ProjectRadar

set -e

API_KEY="${NANO_BANANA_API_KEY:-}"
OUTPUT_DIR="src/frontend/static/assets"

if [ -z "$API_KEY" ]; then
  echo "⚠️  NANO_BANANA_API_KEY not set. Using placeholder assets."
  mkdir -p "$OUTPUT_DIR"
  
  # Create simple SVG placeholders
  cat > "$OUTPUT_DIR/hero-bg.svg" << 'EOF'
<svg width="1920" height="400" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#6366F1;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#8B5CF6;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="1920" height="400" fill="url(#grad)"/>
  <circle cx="200" cy="100" r="150" fill="rgba(255,255,255,0.1)"/>
  <circle cx="1700" cy="300" r="200" fill="rgba(255,255,255,0.05)"/>
  <ellipse cx="960" cy="200" rx="400" ry="100" fill="rgba(255,255,255,0.08)"/>
</svg>
EOF

  echo "✅ Placeholder hero background created"
  exit 0
fi

echo "🍌 Generating Nano Banana assets..."
mkdir -p "$OUTPUT_DIR"

# Hero background
echo "  → Hero background..."
curl -s -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "abstract organic flowing shapes, soft gradient indigo and purple, minimalist, clean, 4k wallpaper",
    "width": 1920,
    "height": 400,
    "style": "minimal"
  }' \
  -o "$OUTPUT_DIR/hero-bg.png" && echo "    ✅ Hero bg" || echo "    ❌ Failed"

# Status icons
echo "  → Status icons..."
curl -s -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "green checkmark icon, minimal flat design, white background", "width": 64, "height": 64, "style": "flat"}' \
  -o "$OUTPUT_DIR/icon-check.png" && echo "    ✅ Check" || echo "    ❌ Failed"

curl -s -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "upward arrow icon, amber color, minimal flat, white background", "width": 64, "height": 64, "style": "flat"}' \
  -o "$OUTPUT_DIR/icon-arrow-up.png" && echo "    ✅ Arrow up" || echo "    ❌ Failed"

curl -s -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "downward arrow icon, blue color, minimal flat, white background", "width": 64, "height": 64, "style": "flat"}' \
  -o "$OUTPUT_DIR/icon-arrow-down.png" && echo "    ✅ Arrow down" || echo "    ❌ Failed"

curl -s -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "warning triangle icon, red, minimal flat, white background", "width": 64, "height": 64, "style": "flat"}' \
  -o "$OUTPUT_DIR/icon-warning.png" && echo "    ✅ Warning" || echo "    ❌ Failed"

curl -s -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "pencil edit icon, gray, minimal flat, white background", "width": 64, "height": 64, "style": "flat"}' \
  -o "$OUTPUT_DIR/icon-edit.png" && echo "    ✅ Edit" || echo "    ❌ Failed"

# Background pattern
echo "  → Background pattern..."
curl -s -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "subtle geometric pattern, very light gray, seamless tile, minimal", "width": 200, "height": 200, "style": "pattern"}' \
  -o "$OUTPUT_DIR/pattern-geo.png" && echo "    ✅ Pattern" || echo "    ❌ Failed"

# Loading spinner
echo "  → Loading spinner..."
curl -s -X POST "https://api.nanobanana.com/v1/generate" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "loading spinner, indigo dots in circle, transparent background, minimal", "width": 48, "height": 48, "style": "icon"}' \
  -o "$OUTPUT_DIR/loading-spinner.png" && echo "    ✅ Spinner" || echo "    ❌ Failed"

echo ""
echo "✅ Nano Banana assets generated!"
echo "📁 Output: $OUTPUT_DIR"
