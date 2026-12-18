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
  limits: { fileSize: 200 * 1024 * 1024 }
});

app.get('/', (req, res) => {
  res.send('Luma FFmpeg Server is running!');
});

app.post('/compress', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передан' });

  const inputPath = req.file.path;
  const outputPath = `${inputPath}_out.mp4`;

  // Минимальный расход RAM (< 200 МБ) для бесплатного Render + поддержка HDR/iPhone видео
  const ffmpegArgs = [
    '-y',
    '-threads', '1',
    '-i', inputPath,
    '-vf', "scale='min(1280,iw)':-2,format=yuv420p",
    '-c:v', 'libx264',
    '-preset', 'superfast',
    '-crf', '22',
    '-maxrate', '3200k',
    '-bufsize', '4000k',
    '-max_muxing_queue_size', '512',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    outputPath
  ];

  execFile('ffmpeg', ffmpegArgs, { timeout: 240000, maxBuffer: 1024 * 1024 * 10 }, (err, stdout, stderr) => {
    fs.unlink(inputPath, () => {});

    if (err || !fs.existsSync(outputPath)) {
      const errLines = (stderr || err?.message || '').split('\n').slice(-4).join(' ');
      console.error('FFmpeg error:', errLines);
      return res.status(500).json({ error: `Ошибка FFmpeg: ${errLines}` });
    }

    res.sendFile(path.resolve(outputPath), () => {
      fs.unlink(outputPath, () => {});
    });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
