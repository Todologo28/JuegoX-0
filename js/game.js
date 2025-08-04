// game.js
// Clase principal: contiene el tablero 3D, lógica de turnos y render con Three.js
class AdvancedTicTacToe3D {
    constructor() {
        // Estado del juego
        this.board = Array(3).fill().map(() => Array(3).fill().map(() => Array(3).fill('')));
        this.currentPlayer = 'X';
        this.gameOver = false;
        this.scores = { X: 0, O: 0 };
        this.moveCount = 0;

        // Motor gráfico
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.cubes = [];
        this.particles = [];
        this.lights = [];

        // Controles / efectos
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.autoRotate = false;
        this.wireframeMode = false;
        this.cameraMode = 0; // 0: orbital, 1: lateral, 2: superior

        // Performance
        this.frameCount = 0;
        this.lastTime = performance.now();
        this.fps = 0;

        this.winningCombinations = this.generateWinningCombinations();
        this.init();
    }

    async init() {
        await this.setupThreeJS();
        await this.createEnvironment();
        await this.createGameBoard();
        this.setupEventListeners();
        this.setupKeyboardControls();

        // Oculta loader, muestra UI
        document.getElementById('loading').style.display = 'none';
        document.getElementById('gameUI').style.display = 'block';

        this.animate();
    }

    async setupThreeJS() {
        // Escena + niebla
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a0a);
        this.scene.fog = new THREE.Fog(0x0a0a0a, 10, 50);

        // Cámara
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.setCameraPosition(0);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;

        document.getElementById('gameContainer').appendChild(this.renderer.domElement);
    }

    async createEnvironment() {
        // Luces
        const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
        this.scene.add(ambientLight);

        const mainLight = new THREE.DirectionalLight(0xffffff, 1);
        mainLight.position.set(10, 10, 5);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.near = 0.5;
        mainLight.shadow.camera.far = 50;
        this.scene.add(mainLight);
        this.lights.push(mainLight);

        const accentLight1 = new THREE.PointLight(0x00ff88, 0.5, 20);
        accentLight1.position.set(-8, 5, 8);
        this.scene.add(accentLight1);
        this.lights.push(accentLight1);

        const accentLight2 = new THREE.PointLight(0x00d4ff, 0.5, 20);
        accentLight2.position.set(8, 5, -8);
        this.scene.add(accentLight2);
        this.lights.push(accentLight2);

        // Partículas de fondo
        this.createParticleSystem();

        // Plano de referencia
        const planeGeometry = new THREE.PlaneGeometry(50, 50);
        const planeMaterial = new THREE.MeshLambertMaterial({ color: 0x111111, transparent: true, opacity: 0.1 });
        const plane = new THREE.Mesh(planeGeometry, planeMaterial);
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = -4;
        plane.receiveShadow = true;
        this.scene.add(plane);
    }

    createParticleSystem() {
        const particleCount = 200;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount * 3; i += 3) {
            positions[i] = (Math.random() - 0.5) * 100;
            positions[i + 1] = (Math.random() - 0.5) * 100;
            positions[i + 2] = (Math.random() - 0.5) * 100;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const material = new THREE.PointsMaterial({
            color: 0x00ff88, size: 0.5, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending
        });

        const particles = new THREE.Points(geometry, material);
        this.scene.add(particles);
        this.particles.push(particles);
    }

    async createGameBoard() {
        const spacing = 2.5;
        const offset = -spacing;

        for (let level = 0; level < 3; level++) {
            for (let row = 0; row < 3; row++) {
                for (let col = 0; col < 3; col++) {
                    await this.createGameCube(level, row, col, spacing, offset);
                }
            }
        }
    }

    async createGameCube(level, row, col, spacing, offset) {
        const geometry = new THREE.BoxGeometry(2, 2, 2, 2, 2, 2);
        const material = new THREE.MeshPhysicalMaterial({
            color: 0x333333, metalness: 0.1, roughness: 0.7, transparent: true, opacity: 0.8,
            clearcoat: 0.3, clearcoatRoughness: 0.25
        });

        const cube = new THREE.Mesh(geometry, material);
        cube.position.set(col * spacing + offset, level * spacing + offset, row * spacing + offset);
        cube.castShadow = true;
        cube.receiveShadow = true;

        // “bordes” glow
        const edges = new THREE.EdgesGeometry(geometry);
        const lineMaterial = new THREE.LineBasicMaterial({ color: 0x00ff88, linewidth: 2, transparent: true, opacity: 0.6 });
        const line = new THREE.LineSegments(edges, lineMaterial);
        cube.add(line);

        cube.userData = { level, row, col, originalMaterial: material.clone() };
        this.scene.add(cube);
        this.cubes.push(cube);

        // Animación de entrada
        cube.scale.set(0, 0, 0);
        this.animateScale(cube, new THREE.Vector3(1, 1, 1), 500 + Math.random() * 1000);
    }

    setupEventListeners() {
        this.renderer.domElement.addEventListener('click', (e) => this.onCubeClick(e));
        this.renderer.domElement.addEventListener('mousemove', (e) => this.onMouseMove(e));
        window.addEventListener('resize', () => this.onWindowResize());
        this.setupAdvancedCameraControls();
    }

    setupKeyboardControls() {
        document.addEventListener('keydown', (event) => {
            switch (event.code) {
                case 'Space': event.preventDefault(); this.toggleAutoRotate(); break;
                case 'KeyR': this.reset(); break;
                case 'KeyC': this.changeCamera(); break;
                case 'KeyW': this.toggleWireframe(); break;
            }
        });
    }

    setupAdvancedCameraControls() {
        let isDragging = false;
        let previousMousePosition = { x: 0, y: 0 };

        this.renderer.domElement.addEventListener('mousedown', (e) => {
            if (e.button === 0) { isDragging = true; previousMousePosition = { x: e.clientX, y: e.clientY }; }
        });

        this.renderer.domElement.addEventListener('mousemove', (e) => {
            if (isDragging && this.cameraMode === 0) {
                const deltaMove = { x: e.clientX - previousMousePosition.x, y: e.clientY - previousMousePosition.y };
                const rotationSpeed = 0.008;
                const spherical = new THREE.Spherical();
                spherical.setFromVector3(this.camera.position);
                spherical.theta -= deltaMove.x * rotationSpeed;
                spherical.phi += deltaMove.y * rotationSpeed;
                spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi));
                this.camera.position.setFromSpherical(spherical);
                this.camera.lookAt(0, 0, 0);
                previousMousePosition = { x: e.clientX, y: e.clientY };
            }
        });

        this.renderer.domElement.addEventListener('mouseup', () => { isDragging = false; });

        // Zoom suave
        this.renderer.domElement.addEventListener('wheel', (e) => {
            e.preventDefault();
            const zoomSpeed = 0.05;
            const direction = e.deltaY > 0 ? 1 : -1;
            const newScale = 1 + direction * zoomSpeed;
            this.camera.position.multiplyScalar(newScale);
            const distance = this.camera.position.length();
            if (distance < 6) this.camera.position.normalize().multiplyScalar(6);
            if (distance > 25) this.camera.position.normalize().multiplyScalar(25);
        });
    }

    onMouseMove(event) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        // Hover highlight
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.cubes);

        this.cubes.forEach(cube => {
            if (this.board[cube.userData.level][cube.userData.row][cube.userData.col] === '') {
                cube.material.emissive.setHex(0x000000);
            }
        });

        if (intersects.length > 0 && !this.gameOver) {
            const cube = intersects[0].object;
            if (this.board[cube.userData.level][cube.userData.row][cube.userData.col] === '') {
                cube.material.emissive.setHex(0x222222);
            }
        }
    }

    onCubeClick(event) {
        if (this.gameOver) return;

        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.cubes);

        if (intersects.length > 0) {
            const cube = intersects[0].object;
            const { level, row, col } = cube.userData;
            this.makeMove(level, row, col, cube);
        }
    }

    makeMove(level, row, col, cube) {
        if (this.board[level][row][col] !== '') return;

        this.board[level][row][col] = this.currentPlayer;
        this.moveCount++;
        this.updateCubeVisual(cube, this.currentPlayer);
        this.createMoveEffect(cube.position);

        if (this.checkWin()) {
            this.gameOver = true;
            this.scores[this.currentPlayer]++;
            this.showWinner();
            this.createVictoryEffect();
        } else if (this.checkDraw()) {
            this.gameOver = true;
            this.showDraw();
        } else {
            this.currentPlayer = this.currentPlayer === 'X' ? 'O' : 'X';
            this.updateCurrentPlayer();
        }
        this.updateStats();
    }

    updateCubeVisual(cube, player) {
        const color = player === 'X' ? 0xff6b6b : 0x4ecdc4;
        const emissiveColor = player === 'X' ? 0x330000 : 0x003333;
        cube.material.color.setHex(color);
        cube.material.emissive.setHex(emissiveColor);
        cube.material.opacity = 1;
        cube.material.metalness = 0.3;
        cube.material.roughness = 0.4;
        this.createPlayerSymbol(cube, player);

        const originalScale = cube.scale.clone();
        cube.scale.multiplyScalar(1.3);
        this.animateScale(cube, originalScale, 200);
    }

    createPlayerSymbol(cube, player) {
        const symbolGroup = new THREE.Group();
        if (player === 'X') {
            const cylinderGeometry = new THREE.CylinderGeometry(0.08, 0.08, 1.5);
            const material = new THREE.MeshPhysicalMaterial({
                color: 0xffffff, metalness: 0.2, roughness: 0.3, emissive: 0x440000, emissiveIntensity: 0.2
            });
            const line1 = new THREE.Mesh(cylinderGeometry, material);
            const line2 = new THREE.Mesh(cylinderGeometry, material);
            line1.rotation.z = Math.PI / 4;
            line2.rotation.z = -Math.PI / 4;
            line1.castShadow = true; line2.castShadow = true;
            symbolGroup.add(line1); symbolGroup.add(line2);
        } else {
            const torusGeometry = new THREE.TorusGeometry(0.6, 0.15, 8, 16);
            const material = new THREE.MeshPhysicalMaterial({
                color: 0xffffff, metalness: 0.2, roughness: 0.3, emissive: 0x004444, emissiveIntensity: 0.2
            });
            const torus = new THREE.Mesh(torusGeometry, material);
            torus.castShadow = true;
            symbolGroup.add(torus);
        }
        cube.add(symbolGroup);
        cube.userData.symbol = symbolGroup;
    }

    createMoveEffect(position) {
        const particleCount = 20;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const velocities = [];

        for (let i = 0; i < particleCount; i++) {
            const i3 = i * 3;
            positions[i3] = position.x + (Math.random() - 0.5) * 0.5;
            positions[i3 + 1] = position.y + (Math.random() - 0.5) * 0.5;
            positions[i3 + 2] = position.z + (Math.random() - 0.5) * 0.5;
            velocities.push({ x: (Math.random() - 0.5) * 0.2, y: Math.random() * 0.3, z: (Math.random() - 0.5) * 0.2 });
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const material = new THREE.PointsMaterial({
            color: this.currentPlayer === 'X' ? 0xff6b6b : 0x4ecdc4,
            size: 2, transparent: true, opacity: 1, blending: THREE.AdditiveBlending
        });

        const particles = new THREE.Points(geometry, material);
        this.scene.add(particles);

        let opacity = 1;
        const animate = () => {
            const pos = particles.geometry.attributes.position.array;
            for (let i = 0; i < particleCount; i++) {
                const i3 = i * 3;
                pos[i3] += velocities[i].x;
                pos[i3 + 1] += velocities[i].y;
                pos[i3 + 2] += velocities[i].z;
                velocities[i].y -= 0.01;
            }
            particles.geometry.attributes.position.needsUpdate = true;
            opacity -= 0.02;
            particles.material.opacity = opacity;
            if (opacity > 0) requestAnimationFrame(animate);
            else this.scene.remove(particles);
        };
        animate();
    }

    createVictoryEffect() {
        for (let i = 0; i < 5; i++) {
            setTimeout(() => {
                this.createFirework(new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 8 + 2, (Math.random() - 0.5) * 10));
            }, i * 200);
        }
    }

    createFirework(position) {
        const particleCount = 50;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const velocities = [];
        const color = new THREE.Color(); color.setHSL(Math.random(), 0.8, 0.6);

        for (let i = 0; i < particleCount; i++) {
            const i3 = i * 3;
            positions[i3] = position.x; positions[i3 + 1] = position.y; positions[i3 + 2] = position.z;
            colors[i3] = color.r; colors[i3 + 1] = color.g; colors[i3 + 2] = color.b;
            const phi = Math.random() * Math.PI * 2, theta = Math.random() * Math.PI, speed = Math.random() * 0.5 + 0.1;
            velocities.push({ x: Math.sin(theta) * Math.cos(phi) * speed, y: Math.cos(theta) * speed, z: Math.sin(theta) * Math.sin(phi) * speed });
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const material = new THREE.PointsMaterial({ size: 3, transparent: true, opacity: 1, vertexColors: true, blending: THREE.AdditiveBlending });
        const firework = new THREE.Points(geometry, material);
        this.scene.add(firework);

        let opacity = 1, life = 100;
        const animate = () => {
            const pos = firework.geometry.attributes.position.array;
            for (let i = 0; i < particleCount; i++) {
                const i3 = i * 3;
                pos[i3] += velocities[i].x; pos[i3 + 1] += velocities[i].y; pos[i3 + 2] += velocities[i].z;
                velocities[i].y -= 0.02;
            }
            firework.geometry.attributes.position.needsUpdate = true;
            opacity -= 0.01; firework.material.opacity = opacity; life--;
            if (life > 0) requestAnimationFrame(animate); else this.scene.remove(firework);
        };
        animate();
    }

    generateWinningCombinations() {
        const combinations = [];
        // filas por nivel
        for (let l = 0; l < 3; l++) for (let r = 0; r < 3; r++) combinations.push([[l, r, 0],[l, r, 1],[l, r, 2]]);
        // columnas por nivel
        for (let l = 0; l < 3; l++) for (let c = 0; c < 3; c++) combinations.push([[l, 0, c],[l, 1, c],[l, 2, c]]);
        // diagonales por nivel
        for (let l = 0; l < 3; l++) {
            combinations.push([[l, 0, 0],[l, 1, 1],[l, 2, 2]]);
            combinations.push([[l, 0, 2],[l, 1, 1],[l, 2, 0]]);
        }
        // verticales entre niveles
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) combinations.push([[0, r, c],[1, r, c],[2, r, c]]);
        // diagonales 3D
        combinations.push([[0,0,0],[1,1,1],[2,2,2]]);
        combinations.push([[0,0,2],[1,1,1],[2,2,0]]);
        combinations.push([[0,2,0],[1,1,1],[2,0,2]]);
        combinations.push([[0,2,2],[1,1,1],[2,0,0]]);
        // diagonales en planos 3D
        for (let i = 0; i < 3; i++) {
            combinations.push([[0, i, 0],[1, i, 1],[2, i, 2]]);
            combinations.push([[0, i, 2],[1, i, 1],[2, i, 0]]);
            combinations.push([[i, 0, 0],[i, 1, 1],[i, 2, 2]]);
            combinations.push([[i, 0, 2],[i, 1, 1],[i, 2, 0]]);
        }
        return combinations;
    }

    checkWin() {
        for (const combo of this.winningCombinations) {
            const [a, b, c] = combo;
            const v1 = this.board[a[0]][a[1]][a[2]];
            const v2 = this.board[b[0]][b[1]][b[2]];
            const v3 = this.board[c[0]][c[1]][c[2]];
            if (v1 && v1 === v2 && v2 === v3) { this.highlightWinningCombination(combo); return true; }
        }
        return false;
    }

    highlightWinningCombination(combo) {
        combo.forEach(([l, r, c]) => {
            const cube = this.cubes.find(x => x.userData.level === l && x.userData.row === r && x.userData.col === c);
            if (cube) { cube.material.emissive.setHex(0x444400); this.animateWinningCube(cube); }
        });
        this.createWinningLine(combo);
    }

    createWinningLine(combo) {
        const points = combo.map(([l, r, c]) => {
            const cube = this.cubes.find(x => x.userData.level === l && x.userData.row === r && x.userData.col === c);
            return cube.position.clone();
        });
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({ color: 0xffd700, linewidth: 5, transparent: true, opacity: 0.8 });
        const line = new THREE.Line(geometry, material);
        this.scene.add(line);

        let t = 0;
        const animate = () => {
            t += 0.05;
            line.material.opacity = Math.sin(t) * 0.5 + 0.5;
            if (this.gameOver) requestAnimationFrame(animate);
        };
        animate();
    }

    animateWinningCube(cube) {
        const oy = cube.position.y; let t = 0;
        const anim = () => {
            t += 0.1; cube.position.y = oy + Math.sin(t) * 0.2; cube.rotation.y += 0.02;
            if (this.gameOver) requestAnimationFrame(anim);
        };
        anim();
    }

    checkDraw() { return this.moveCount >= 27; }

    showWinner() {
        const msg = document.getElementById('winnerMessage');
        const cls = this.currentPlayer === 'X' ? 'player-x' : 'player-o';
        msg.innerHTML = `🎉 ¡<span class="${cls}">Jugador ${this.currentPlayer}</span> Gana!`;
        msg.style.display = 'block';
        document.getElementById('currentPlayer').style.display = 'none';
        this.updateScoreboard();
    }

    showDraw() {
        const msg = document.getElementById('winnerMessage');
        msg.innerHTML = '🤝 ¡Empate!';
        msg.style.display = 'block';
        document.getElementById('currentPlayer').style.display = 'none';
    }

    updateCurrentPlayer() {
        const cls = this.currentPlayer === 'X' ? 'player-x' : 'player-o';
        document.getElementById('currentPlayer').innerHTML = `Turno: <span class="${cls}">Jugador ${this.currentPlayer}</span>`;
    }

    updateScoreboard() {
        document.getElementById('scoreX').textContent = this.scores.X;
        document.getElementById('scoreO').textContent = this.scores.O;
    }

    updateStats() {
        document.getElementById('moves').textContent = this.moveCount;
        document.getElementById('polygons').textContent = this.renderer.info.render.triangles;
    }

    setCameraPosition(mode) {
        this.cameraMode = mode;
        const distance = 12;
        if (mode === 0) this.camera.position.set(distance * 0.7, distance * 0.7, distance * 0.7);
        if (mode === 1) this.camera.position.set(distance, 0, 0);
        if (mode === 2) this.camera.position.set(0, distance, 0);
        this.camera.lookAt(0, 0, 0);
    }

    animateScale(object, targetScale, duration) {
        const startScale = object.scale.clone();
        const startTime = Date.now();
        const anim = () => {
            const elapsed = Date.now() - startTime;
            const p = Math.min(elapsed / duration, 1);
            object.scale.lerpVectors(startScale, targetScale, this.easeOutBounce(p));
            if (p < 1) requestAnimationFrame(anim);
        };
        anim();
    }

    easeOutBounce(t) {
        const n1 = 7.5625, d1 = 2.75;
        if (t < 1 / d1) return n1 * t * t;
        else if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
        else if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
        else return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }

    reset() {
        // Reinicia tablero y UI
        this.board = Array(3).fill().map(() => Array(3).fill().map(() => Array(3).fill('')));
        this.currentPlayer = 'X';
        this.gameOver = false;
        this.moveCount = 0;

        document.getElementById('winnerMessage').style.display = 'none';
        document.getElementById('currentPlayer').style.display = 'block';
        this.updateCurrentPlayer();
        this.updateStats();

        // Restablece cubos
        this.cubes.forEach(cube => {
            cube.material.color.setHex(0x333333);
            cube.material.emissive.setHex(0x000000);
            cube.material.opacity = 0.8;
            cube.scale.set(1, 1, 1);
            cube.rotation.set(0, 0, 0);
            if (cube.userData.symbol) { cube.remove(cube.userData.symbol); cube.userData.symbol = null; }
        });

        // Limpia líneas y partículas temporales
        const toRemove = [];
        this.scene.traverse((obj) => {
            if (obj.type === 'Line' || (obj.type === 'Points' && !this.particles.includes(obj))) toRemove.push(obj);
        });
        toRemove.forEach(o => this.scene.remove(o));
    }

    toggleAutoRotate() { this.autoRotate = !this.autoRotate; }
    changeCamera() { this.cameraMode = (this.cameraMode + 1) % 3; this.setCameraPosition(this.cameraMode); }
    toggleWireframe() { this.wireframeMode = !this.wireframeMode; this.cubes.forEach(c => { c.material.wireframe = this.wireframeMode; }); }

    animate() {
        requestAnimationFrame(() => this.animate());

        // FPS
        this.frameCount++;
        const now = performance.now();
        if (now - this.lastTime >= 1000) {
            this.fps = Math.round(this.frameCount * 1000 / (now - this.lastTime));
            const fpsNode = document.getElementById('fps');
            if (fpsNode) fpsNode.textContent = this.fps;
            this.frameCount = 0;
            this.lastTime = now;
        }

        if (this.autoRotate) this.scene.rotation.y += 0.005;

        // Partículas de fondo
        this.particles.forEach(p => { p.rotation.y += 0.001; });

        // Luces “vivas”
        const t = Date.now() * 0.001;
        this.lights.forEach((l, i) => { if (l.type === 'PointLight') l.intensity = 0.5 + Math.sin(t + i * Math.PI) * 0.2; });

        this.renderer.render(this.scene, this.camera);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
}

// Export global (opcional). En este caso lo usamos desde main.js vía window.game.
