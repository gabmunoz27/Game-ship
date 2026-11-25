// Las imágenes y fuentes pequeñas se incrustan en el propio código, así el juego compilado no depende de archivos sueltos.
export default { build: { rollupOptions: { input: { game: 'index.html', room: 'room.html' } }, assetsInlineLimit: 200000, chunkSizeWarningLimit: 1500 } };
