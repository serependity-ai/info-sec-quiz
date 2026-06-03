# 📚 信息安全刷题网站

一个轻量级的信息安全刷题练习网站，支持单选题、判断题刷题和简答题答案查看。

## 功能特点

- 📝 **单选题** (65题) - 选择答案、确认、查看解析
- ✅ **判断题** (30题) - 对/错选择、即时反馈
- 📖 **简答题** (22题) - 直接显示标准答案
- 📊 做题进度自动保存 (localStorage)
- 📱 移动端优先，完美适配手机
- 🌓 自动支持深色模式
- ⌨️ 键盘快捷键 (A/B/C/D 选择，Enter 确认/下一题)

## 本地运行

由于使用了 `fetch()` 加载 JSON 题库，需要通过 HTTP 服务器运行（不能直接双击 HTML 文件）。

### 方法一：Python（推荐）

```bash
cd 信息安全习题
python -m http.server 8000
```

然后访问 http://localhost:8000

### 方法二：Node.js

```bash
npx serve .
```

### 方法三：VS Code

安装 "Live Server" 扩展，右键 `index.html` → "Open with Live Server"

## 手机测试

1. 确保手机和电脑在同一 WiFi 网络
2. 查看电脑的局域网 IP 地址：
   - Windows: `ipconfig` → 找到 IPv4 地址（如 192.168.1.100）
   - Mac: `ifconfig` → 找到 inet 地址
3. 在手机浏览器访问：`http://192.168.1.100:8000`

## 部署到 GitHub Pages

### 1. 创建 GitHub 仓库

```bash
git init
git add .
git commit -m "feat: 信息安全刷题网站"
git branch -M main
git remote add origin https://github.com/你的用户名/你的仓库名.git
git push -u origin main
```

### 2. 开启 GitHub Pages

1. 打开仓库页面 → Settings → Pages
2. Source 选择 "Deploy from a branch"
3. Branch 选择 `main`，文件夹选 `/ (root)`
4. 点击 Save

### 3. 访问网站

等待 1-2 分钟后访问：
`https://你的用户名.github.io/你的仓库名/`

## 项目结构

```
信息安全习题/
├── index.html              # 主页面
├── css/
│   └── style.css           # 样式文件
├── js/
│   └── app.js              # 应用逻辑
├── data/
│   └── questions.json      # 题库数据
├── README.md               # 说明文档
└── 信息安全.txt             # 原始题目文件
```

## 技术栈

- 纯 HTML / CSS / JavaScript（无框架依赖）
- 响应式设计，移动端优先
- localStorage 本地持久化
