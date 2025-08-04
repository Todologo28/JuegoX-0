// main.js
// Inicializa el juego y expone funciones globales usadas por los botones del HTML.

let game;

// Iniciar cuando la página carga
window.addEventListener('load', () => {
    game = new AdvancedTicTacToe3D();
    // Lo dejamos en window por si quieres acceder desde consola del navegador
    window.game = game;
});

// Funciones globales para los botones (html onclick)
function resetGame() { if (game) game.reset(); }
function toggleAutoRotate() { if (game) game.toggleAutoRotate(); }
function changeCamera() { if (game) game.changeCamera(); }
function toggleWireframe() { if (game) game.toggleWireframe(); }

function showTechnicalInfo() {
    if (!game) return;
    const info =
        `🎮 INFORMACIÓN TÉCNICA DEL PROYECTO\n\n` +
        `📊 Estadísticas del Motor Gráfico:\n` +
        `• WebGL Renderer con Three.js r128\n` +
        `• ${game.cubes.length} objetos 3D renderizados\n` +
        `• ${game.winningCombinations.length} algoritmos de detección\n` +
        `• Sistema de partículas dinámicas\n` +
        `• Iluminación física en tiempo real\n` +
        `• Materiales PBR (Physically Based Rendering)\n` +
        `• Antialiasing y optimización automática\n` +
        `• Animaciones interpoladas con easing\n` +
        `• Raycast para interacción 3D\n` +
        `• Sistema de sombras en tiempo.\n\n` +
        `🎯 Características del Juego:\n` +
        `• Cubo 3x3x3 = 27 posiciones jugables\n` +
        `• 49 combinaciones ganadoras diferentes\n` +
        `• IA de detección de patrones 3D\n` +
        `• Efectos visuales procedurales\n` +
        `• Control de cámara orbital avanzado\n\n` +
        `💻 Rendimiento Actual:\n` +
        `• FPS: ${game.fps}\n` +
        `• Polígonos: ${game.renderer.info.render.triangles}\n` +
        `• Llamadas de dibujo: ${game.renderer.info.render.calls}`;
    alert(info);
}

// Exponer funciones al scope global (necesario por los atributos onclick del HTML)
window.resetGame = resetGame;
window.toggleAutoRotate = toggleAutoRotate;
window.changeCamera = changeCamera;
window.toggleWireframe = toggleWireframe;
window.showTechnicalInfo = showTechnicalInfo;
