const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());

const upload = multer({
  dest: '/tmp/',
  limits: { fileSize: 150 * 1024 * 1024 }
});

app.get('/', (req, res) => {
  res.send('Luma FFmpeg Server is running!');
});

app.post('/compress', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передан' });

  const inputPath = req.file.path;
  const outputPath = `${inputPath}_out.mp4`;

  // Универсальный фильтр: корректно сжимает и горизонтальные (16:9), и вертикальные (9:16) видео без кода 255
  const ffmpegArgs = [
    '-y',
    '-threads', '1',
    '-i', inputPath,
    '-vf', "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))',format=yuv420p",
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-x264-params', 'rc-lookahead=10:ref=1:bframes=0',
    '-crf', '21',
    '-maxrate', '3200k',
    '-bufsize', '4000k',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    outputPath
  ];

  execFile('ffmpeg', ffmpegArgs, { timeout: 240000, maxBuffer: 1024 * 1024 * 10 }, (err, stdout, stderr) => {
    fs.unlink(inputPath, () => {});

    if (err || !fs.existsSync(outputPath)) {
      const lines = (stderr || err?.message || '').split('\n').filter(l => l.trim() && !l.includes('frame='));
      const realError = lines.slice(-3).join(' | ');
      return res.status(500).json({ error: `Ошибка FFmpeg (${err?.code}): ${realError}` });
    }

    res.sendFile(path.resolve(outputPath), () => {
      fs.unlink(outputPath, () => {});
    });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
