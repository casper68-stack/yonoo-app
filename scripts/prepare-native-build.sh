#!/bin/bash

# Yonoo Native App Build Preparation Script
# This script prepares the web app for Capacitor native builds

echo "=== Yonoo Native App Build Preparation ==="
echo ""

# Create www directory for Capacitor
echo "1. Creating www directory..."
rm -rf www
mkdir -p www

# Copy static assets
echo "2. Copying static assets..."
cp -r static www/
cp index.html www/
cp app.html www/
cp auth.html www/ 2>/dev/null || true
cp pricing.html www/ 2>/dev/null || true

# Copy additional HTML pages
echo "3. Copying additional pages..."
for file in *.html; do
    if [ -f "$file" ]; then
        cp "$file" www/
    fi
done

# Create a simple redirect for the root
echo "4. Setting up routing..."

# Copy icons to the root level for native apps
echo "5. Copying app icons..."
mkdir -p www/icons
cp static/icons/* www/icons/ 2>/dev/null || true

echo ""
echo "=== Build preparation complete! ==="
echo ""
echo "Next steps:"
echo "1. Run 'npx cap add ios' to add iOS platform"
echo "2. Run 'npx cap add android' to add Android platform"
echo "3. Run 'npx cap sync' to sync web assets"
echo "4. Run 'npx cap open ios' to open Xcode"
echo "5. Run 'npx cap open android' to open Android Studio"
