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
  limits: { fileSize: 250 * 1024 * 1024 }
});

app.get('/', (req, res) => {
  res.send('Luma FFmpeg Server is running!');
});

app.post('/compress', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передан' });

  const inputPath = req.file.path;
  const outputPath = `${inputPath}_out.mp4`;

  // Оптимизировано под 512 МБ RAM Render: высокая чёткость без переполнения памяти
  const ffmpegArgs = [
    '-y',
    '-threads', '2',
    '-i', inputPath,
    '-vf', "scale='min(1280,iw)':-2:flags=lanczos",
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-tune', 'film',
    '-profile:v', 'high',
    '-pix_fmt', 'yuv420p',
    '-crf', '21',
    '-maxrate', '3500k',
    '-bufsize', '5000k',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    outputPath
  ];

  execFile('ffmpeg', ffmpegArgs, { timeout: 180000 }, (err) => {
    fs.unlink(inputPath, () => {});

    if (err || !fs.existsSync(outputPath)) {
      return res.status(500).json({ error: 'Ошибка сжатия на сервере' });
    }

    res.sendFile(path.resolve(outputPath), () => {
      fs.unlink(outputPath, () => {});
    });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
