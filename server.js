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
  limits: { fileSize: 300 * 1024 * 1024 } // принимаем исходники до 300 МБ
});

app.get('/', (req, res) => {
  res.send('Luma FFmpeg Server is running!');
});

app.post('/compress', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передан' });

  const inputPath = req.file.path;
  const outputPath = `${inputPath}_out.mp4`;

  // Профессиональные настройки YouTube (кристальная чёткость без мыла и ореолов)
  const ffmpegArgs = [
    '-y',
    '-i', inputPath,
    '-vf', "scale='min(1280,iw)':-2:flags=lanczos",
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-tune', 'film',
    '-profile:v', 'high',
    '-level', '4.1',
    '-pix_fmt', 'yuv420p',
    '-crf', '20',
    '-maxrate', '4200k',
    '-bufsize', '8400k',
    '-deblock', '-1:-1',
    '-c:a', 'aac',
    '-b:a', '160k',
    '-movflags', '+faststart',
    outputPath
  ];

  execFile('ffmpeg', ffmpegArgs, (err) => {
    // Удаляем исходный тяжёлый файл сразу после кодирования
    fs.unlink(inputPath, () => {});

    if (err || !fs.existsSync(outputPath)) {
      return res.status(500).json({ error: 'Ошибка сжатия на сервере' });
    }

    res.sendFile(path.resolve(outputPath), () => {
      // Удаляем сжатый файл с сервера сразу после отправки клиенту
      fs.unlink(outputPath, () => {});
    });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
