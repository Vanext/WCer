#!/bin/bash

# Vercel 部署脚本 (针对 Mac/Linux)

echo "🔵 正在准备部署到 Vercel..."
echo "ℹ️  说明: 如果这是你首次在本地部署，系统会提示你关联项目。"
echo "   - Set up and deploy? [Y/n] -> 输入 Y"
echo "   - Which scope? -> 直接回车 (默认)"
echo "   - Link to existing project? [Y/n] -> 输入 Y (如果项目已存在) 或 N (如果是新项目)"
echo "   - What's the name of your existing project? -> 输入你在 Vercel 上的项目名 (通常是 WCer 或 smart-money-dash)"
echo "---------------------------------------------------"

# 检查是否安装了 vercel
if ! command -v vercel &> /dev/null; then
    # 尝试用 npx
    echo "📦 使用 npx vercel 进行部署..."
    npx -y vercel --prod
else
    echo "🚀 使用 vercel CLI 进行部署..."
    vercel --prod
fi

echo "---------------------------------------------------"
if [ $? -eq 0 ]; then
    echo "✅ 部署成功！也就是上面的 Production 链接。"
else
    echo "❌ 部署失败，请检查上面的错误信息。"
fi
