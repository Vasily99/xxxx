const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// 创建uploads目录
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// 配置文件路径
const configPath = path.join(__dirname, 'config.json');
// 初始化配置文件
if (!fs.existsSync(configPath)) {
    fs.writeFileSync(configPath, JSON.stringify({}));
}

const app = express();
const port = 3000;

// 配置Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

// 中间件
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));
app.use(express.json());

// 新增：获取配置
app.get('/config', (req, res) => {
    try {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        res.json(config);
    } catch (err) {
        res.status(500).json({ error: '读取配置失败' });
    }
});

// 新增：保存配置
app.post('/save-config', (req, res) => {
    try {
        const newConfig = req.body;
        // 读取现有配置并合并
        const existingConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        const updatedConfig = { ...existingConfig, ...newConfig };
        fs.writeFileSync(configPath, JSON.stringify(updatedConfig, null, 2));
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: '保存配置失败' });
    }
});

// 上传报纸底板
app.post('/upload-background', upload.single('background'), (req, res) => {
    const filePath = `/uploads/${req.file.filename}`;
    // 自动保存背景路径到配置
    try {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        config.background = filePath;
        fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    } catch (err) {
        console.error('保存背景路径到配置失败:', err);
    }
    res.send({ filePath });
});

// 上传合成后的图片
app.post('/upload-photo', upload.single('photo'), (req, res) => {
    res.send({ filePath: `/uploads/${req.file.filename}` });
});

// 删除文件
app.delete('/delete-file', (req, res) => {
    const filePath = req.body.filePath;
    if (!filePath || !filePath.startsWith('/uploads/')) {
        return res.status(400).send('无效的文件路径');
    }
    const absolutePath = path.join(__dirname, filePath);
    fs.unlink(absolutePath, (err) => {
        if (err) {
            return res.status(500).send('文件删除失败');
        }
        // 如果删除的是背景图，同步更新配置
        if (filePath.includes('background')) {
            try {
                const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
                if (config.background === filePath) {
                    delete config.background;
                    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
                }
            } catch (err) {
                console.error('删除背景后更新配置失败:', err);
            }
        }
        res.send('文件删除成功');
    });
});

// 启动服务
app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});