// Ultra-Realistic 3D Snake Game with Advanced Graphics
class UltraRealisticSnake3D {
    constructor() {
        this.gameSettings = {
            gridSize: 1.5,
            boardSize: 30,
            initialSnakeLength: 5,
            baseSpeed: 250,
            speedIncrease: 15,
            maxSpeed: 80,
            segmentCount: 20
        };

        this.cameraSettings = {
            position: [0, 25, 25],
            target: [0, 0, 0],
            fov: 45,
            isFixed: true
        };

        this.materials = {
            snake: {
                baseColor: "#2d5016",
                secondaryColor: "#1a3009", 
                metalness: 0.1,
                roughness: 0.3,
                normalScale: 1.5,
                bumpScale: 0.8
            },
            food: {
                color: "#ff4444",
                metalness: 0.0,
                roughness: 0.4,
                emissive: "#330000"
            },
            ground: {
                color: "#4a6b3a",
                metalness: 0.0,
                roughness: 0.9
            }
        };

        this.snakeGeometry = {
            headRadius: 1.2,
            bodyRadius: 1.0,
            tailRadius: 0.3,
            segmentLength: 1.5,
            radialSegments: 12,
            heightSegments: 4
        };

        this.gameState = {
            isPlaying: false,
            isPaused: false,
            score: 0,
            speed: this.gameSettings.baseSpeed,
            gameOver: false
        };

        this.snake = [];
        this.direction = { x: 1, y: 0, z: 0 };
        this.nextDirection = { x: 1, y: 0, z: 0 };
        this.food = null;
        this.lastMoveTime = 0;
        this.animationTime = 0;

        // Calculate safe playing area
        this.playAreaBounds = Math.floor((this.gameSettings.boardSize - 6) / 2); // Leave 3 unit buffer on each side

        // Three.js objects
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.composer = null;
        
        // Game objects
        this.snakeGroup = null;
        this.foodMesh = null;
        this.environmentMap = null;
        this.animationId = null;
        
        this.init();
        this.setupEventListeners();
    }

    init() {
        try {
            this.setupScene();
            this.setupCamera();
            this.setupRenderer();
            this.setupEnvironment();
            this.setupLighting();
            this.createGameBoard();
            this.resetGame();
            this.animate();
            console.log('Ultra-Realistic Snake 3D initialized successfully');
        } catch (error) {
            console.error('Failed to initialize game:', error);
        }
    }

    setupScene() {
        this.scene = new THREE.Scene();
        
        // Create HDR environment map simulation
        this.createEnvironmentMap();
        this.scene.background = new THREE.Color(0x87CEEB);
        this.scene.fog = new THREE.Fog(0x87CEEB, 30, 100);
    }

    setupCamera() {
        // Fixed camera - never moves during gameplay
        this.camera = new THREE.PerspectiveCamera(
            this.cameraSettings.fov,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        
        // Set fixed position and target
        this.camera.position.set(...this.cameraSettings.position);
        this.camera.lookAt(...this.cameraSettings.target);
        
        // Lock camera - it will never move from this position
        this.camera.userData.locked = true;
    }

    setupRenderer() {
        const canvas = document.getElementById('game-canvas');
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: canvas,
            antialias: true,
            alpha: false,
            powerPreference: "high-performance"
        });
        
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        
        // Enable advanced rendering features
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.renderer.physicallyCorrectLights = true;
    }

    createEnvironmentMap() {
        // Create cube render target for environment mapping
        const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256);
        cubeRenderTarget.texture.type = THREE.HalfFloatType;
        
        const cubeCamera = new THREE.CubeCamera(0.1, 1000, cubeRenderTarget);
        
        // Create simple sky gradient for environment
        const skyGeometry = new THREE.SphereGeometry(500, 32, 16);
        const skyMaterial = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(0x87CEEB) },
                bottomColor: { value: new THREE.Color(0x4682B4) },
                offset: { value: 0.5 },
                exponent: { value: 0.6 }
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 topColor;
                uniform vec3 bottomColor;
                uniform float offset;
                uniform float exponent;
                varying vec3 vWorldPosition;
                void main() {
                    float h = normalize(vWorldPosition + offset).y;
                    gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
                }
            `,
            side: THREE.BackSide
        });
        
        const skyMesh = new THREE.Mesh(skyGeometry, skyMaterial);
        this.scene.add(skyMesh);
        
        this.environmentMap = cubeRenderTarget.texture;
    }

    setupEnvironment() {
        // Add atmospheric fog for depth
        this.scene.fog = new THREE.Fog(0x87CEEB, 40, 120);
    }

    setupLighting() {
        // Ambient light
        const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
        this.scene.add(ambientLight);

        // Main directional light (sun)
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(10, 20, 5);
        directionalLight.castShadow = true;
        
        // High-quality shadow settings
        directionalLight.shadow.mapSize.width = 4096;
        directionalLight.shadow.mapSize.height = 4096;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 100;
        directionalLight.shadow.camera.left = -50;
        directionalLight.shadow.camera.right = 50;
        directionalLight.shadow.camera.top = 50;
        directionalLight.shadow.camera.bottom = -50;
        directionalLight.shadow.bias = -0.0001;
        
        this.scene.add(directionalLight);

        // Rim light for snake definition
        const rimLight = new THREE.DirectionalLight(0x00ffff, 0.3);
        rimLight.position.set(-20, 10, -20);
        this.scene.add(rimLight);

        // Point light for ambient illumination
        const pointLight = new THREE.PointLight(0xffeecc, 0.6, 100);
        pointLight.position.set(0, 10, 0);
        pointLight.castShadow = true;
        pointLight.shadow.mapSize.width = 1024;
        pointLight.shadow.mapSize.height = 1024;
        this.scene.add(pointLight);
    }

    createGameBoard() {
        // Create realistic ground plane
        const groundGeometry = new THREE.PlaneGeometry(60, 60, 64, 64);
        
        // Add noise to ground vertices for realism
        const vertices = groundGeometry.attributes.position.array;
        for (let i = 0; i < vertices.length; i += 3) {
            vertices[i + 2] += Math.random() * 0.1 - 0.05; // Y position (height variation)
        }
        groundGeometry.attributes.position.needsUpdate = true;
        groundGeometry.computeVertexNormals();

        const groundMaterial = new THREE.MeshStandardMaterial({
            color: new THREE.Color(this.materials.ground.color),
            metalness: this.materials.ground.metalness,
            roughness: this.materials.ground.roughness,
            envMap: this.environmentMap,
            envMapIntensity: 0.1
        });

        const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
        groundMesh.rotation.x = -Math.PI / 2;
        groundMesh.receiveShadow = true;
        this.scene.add(groundMesh);

        // Create boundary walls
        this.createWalls();
    }

    createWalls() {
        const wallMaterial = new THREE.MeshStandardMaterial({
            color: 0x8B4513,
            metalness: 0.1,
            roughness: 0.7,
            envMap: this.environmentMap,
            envMapIntensity: 0.2
        });

        const wallHeight = 3;
        const wallThickness = 1;
        const boardSize = this.gameSettings.boardSize;

        const walls = [
            { pos: [0, wallHeight/2, -boardSize/2 - wallThickness/2], size: [boardSize + wallThickness, wallHeight, wallThickness] },
            { pos: [0, wallHeight/2, boardSize/2 + wallThickness/2], size: [boardSize + wallThickness, wallHeight, wallThickness] },
            { pos: [boardSize/2 + wallThickness/2, wallHeight/2, 0], size: [wallThickness, wallHeight, boardSize + wallThickness] },
            { pos: [-boardSize/2 - wallThickness/2, wallHeight/2, 0], size: [wallThickness, wallHeight, boardSize + wallThickness] }
        ];

        walls.forEach(wall => {
            const geometry = new THREE.BoxGeometry(...wall.size);
            const mesh = new THREE.Mesh(geometry, wallMaterial);
            mesh.position.set(...wall.pos);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.scene.add(mesh);
        });
    }

    createRealisticSnake() {
        this.snakeGroup = new THREE.Group();
        this.snake = [];

        // Start snake at true center with proper spacing
        for (let i = 0; i < this.gameSettings.initialSnakeLength; i++) {
            const segment = this.createSnakeSegment(i);
            // Position segments in a line going left from center
            const position = { 
                x: -i * this.gameSettings.gridSize, 
                y: 0.5, 
                z: 0 
            };
            
            segment.position.set(position.x, position.y, position.z);
            this.snake.push({ mesh: segment, position: { ...position }, segmentIndex: i });
            this.snakeGroup.add(segment);
        }

        this.scene.add(this.snakeGroup);
    }

    createSnakeSegment(index) {
        const isHead = index === 0;
        const segmentLength = this.snakeGeometry.segmentLength;
        
        // Calculate radius with tapering from head to tail
        const totalLength = this.gameSettings.initialSnakeLength + this.gameState.score;
        let radius;
        
        if (isHead) {
            radius = this.snakeGeometry.headRadius;
        } else {
            const t = index / Math.max(totalLength - 1, 1);
            radius = this.snakeGeometry.bodyRadius * (1 - t) + this.snakeGeometry.tailRadius * t;
        }

        // Create cylindrical geometry for realistic snake body
        const geometry = new THREE.CylinderGeometry(
            radius, radius,
            segmentLength,
            this.snakeGeometry.radialSegments,
            this.snakeGeometry.heightSegments
        );

        // Create realistic snake material with PBR
        const material = new THREE.MeshStandardMaterial({
            color: new THREE.Color(isHead ? "#3d6b20" : this.materials.snake.baseColor),
            metalness: this.materials.snake.metalness,
            roughness: this.materials.snake.roughness,
            envMap: this.environmentMap,
            envMapIntensity: 0.3
        });

        // Add procedural snake skin texture
        this.addSnakeSkinTexture(material, isHead);

        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        
        // Rotate to align with movement direction
        mesh.rotation.z = Math.PI / 2;

        return mesh;
    }

    addSnakeSkinTexture(material, isHead) {
        // Create procedural normal map for snake scales
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const context = canvas.getContext('2d');

        // Create scale pattern
        const imageData = context.createImageData(512, 512);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
            const x = (i / 4) % 512;
            const y = Math.floor((i / 4) / 512);
            
            // Create hexagonal scale pattern
            const scaleX = Math.floor(x / 32);
            const scaleY = Math.floor(y / 32);
            const offsetX = (scaleY % 2) * 16;
            
            const centerX = (scaleX * 32) + 16 + offsetX;
            const centerY = (scaleY * 32) + 16;
            
            const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
            const scaleIntensity = Math.max(0, 1 - (dist / 16));
            
            const normal = 128 + (scaleIntensity * 127);
            
            data[i] = normal;     // R
            data[i + 1] = normal; // G  
            data[i + 2] = 255;    // B
            data[i + 3] = 255;    // A
        }

        context.putImageData(imageData, 0, 0);
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(2, 2);
        
        material.normalMap = texture;
        material.normalScale = new THREE.Vector2(this.materials.snake.normalScale, this.materials.snake.normalScale);
        
        // Add color variation for realism
        if (isHead) {
            material.emissive = new THREE.Color(0x001100);
            material.emissiveIntensity = 0.1;
        }
    }

    createFood() {
        // Create organic food shape (apple-like)
        const geometry = new THREE.SphereGeometry(0.8, 16, 12);
        
        // Deform sphere to make it more apple-like
        const vertices = geometry.attributes.position.array;
        for (let i = 0; i < vertices.length; i += 3) {
            const y = vertices[i + 1];
            const scale = 1 - Math.abs(y) * 0.1;
            vertices[i] *= scale; // X
            vertices[i + 2] *= scale; // Z
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.computeVertexNormals();

        const material = new THREE.MeshStandardMaterial({
            color: new THREE.Color(this.materials.food.color),
            metalness: this.materials.food.metalness,
            roughness: this.materials.food.roughness,
            emissive: new THREE.Color(this.materials.food.emissive),
            emissiveIntensity: 0.3,
            envMap: this.environmentMap,
            envMapIntensity: 0.2
        });

        this.foodMesh = new THREE.Mesh(geometry, material);
        this.foodMesh.castShadow = true;

        // Add glowing effect with point light
        const foodLight = new THREE.PointLight(0xff4444, 0.8, 10);
        foodLight.position.set(0, 1, 0);
        this.foodMesh.add(foodLight);

        this.placeFood();
        this.scene.add(this.foodMesh);
    }

    placeFood() {
        let position;
        let validPosition = false;
        const maxTries = 100;
        let tries = 0;

        while (!validPosition && tries < maxTries) {
            // Use grid-aligned positions within safe bounds
            const gridX = Math.floor(Math.random() * (this.playAreaBounds * 2 + 1)) - this.playAreaBounds;
            const gridZ = Math.floor(Math.random() * (this.playAreaBounds * 2 + 1)) - this.playAreaBounds;
            
            position = {
                x: gridX * this.gameSettings.gridSize,
                y: 1,
                z: gridZ * this.gameSettings.gridSize
            };

            validPosition = !this.snake.some(segment => 
                Math.abs(segment.position.x - position.x) < this.gameSettings.gridSize &&
                Math.abs(segment.position.z - position.z) < this.gameSettings.gridSize
            );
            tries++;
        }

        if (!validPosition) {
            position = { x: 6, y: 1, z: 6 };
        }

        this.food = position;
        this.foodMesh.position.set(position.x, position.y, position.z);
    }

    updateSnakeMovement() {
        if (!this.gameState.isPlaying || this.gameState.isPaused || this.gameState.gameOver) return;

        const currentTime = Date.now();
        if (currentTime - this.lastMoveTime < this.gameState.speed) return;

        this.lastMoveTime = currentTime;
        this.direction = { ...this.nextDirection };

        const head = this.snake[0];
        const newHead = {
            x: head.position.x + this.direction.x * this.gameSettings.gridSize,
            y: 0.5,
            z: head.position.z + this.direction.z * this.gameSettings.gridSize
        };

        // Check boundaries with proper safe area
        const maxBound = this.playAreaBounds * this.gameSettings.gridSize;
        if (Math.abs(newHead.x) > maxBound || Math.abs(newHead.z) > maxBound) {
            this.gameOver('Snake hit the boundary!');
            return;
        }

        // Check self collision
        if (this.snake.some(segment => 
            Math.abs(segment.position.x - newHead.x) < this.gameSettings.gridSize * 0.8 &&
            Math.abs(segment.position.z - newHead.z) < this.gameSettings.gridSize * 0.8)) {
            this.gameOver('Snake hit itself!');
            return;
        }

        // Check food collision
        const ateFood = Math.abs(newHead.x - this.food.x) < this.gameSettings.gridSize &&
                       Math.abs(newHead.z - this.food.z) < this.gameSettings.gridSize;

        if (ateFood) {
            this.eatFood();
        } else {
            // Remove tail
            const tail = this.snake.pop();
            this.snakeGroup.remove(tail.mesh);
        }

        // Add new head
        const newSegment = this.createSnakeSegment(0);
        newSegment.position.set(newHead.x, newHead.y, newHead.z);
        this.snake.unshift({ mesh: newSegment, position: newHead, segmentIndex: 0 });
        this.snakeGroup.add(newSegment);

        // Update segment indices and materials
        this.snake.forEach((segment, index) => {
            segment.segmentIndex = index;
            if (index > 0) {
                // Update material for body segments
                segment.mesh.material.color.setHex(parseInt(this.materials.snake.baseColor.replace('#', '0x')));
                segment.mesh.material.emissive.setHex(0x000000);
            }
        });

        this.updateLength();
    }

    updateSnakeAnimation() {
        // Add undulating motion to snake body
        this.animationTime += 0.02;
        
        this.snake.forEach((segment, index) => {
            if (index > 0) {
                const undulation = Math.sin(this.animationTime + index * 0.2) * 0.1;
                segment.mesh.position.y = 0.5 + undulation;
                
                // Add slight rotation for realistic movement
                const rotation = Math.sin(this.animationTime + index * 0.3) * 0.05;
                segment.mesh.rotation.x = rotation;
            }
        });
    }

    eatFood() {
        this.gameState.score++;
        this.updateScore();
        this.createFoodParticles();
        
        // Increase speed gradually
        if (this.gameState.speed > this.gameSettings.maxSpeed) {
            this.gameState.speed -= this.gameSettings.speedIncrease;
        }
        
        this.updateSpeed();
        this.placeFood();
    }

    createFoodParticles() {
        const particleCount = 30;
        const screenCenter = {
            x: window.innerWidth / 2,
            y: window.innerHeight / 2
        };

        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle food-collect';
            particle.style.left = screenCenter.x + 'px';
            particle.style.top = screenCenter.y + 'px';

            const angle = (i / particleCount) * Math.PI * 2;
            const distance = Math.random() * 150 + 50;
            const x = Math.cos(angle) * distance;
            const y = Math.sin(angle) * distance;

            particle.animate([
                { transform: 'translate(0, 0) scale(1)', opacity: 1 },
                { transform: `translate(${x}px, ${y}px) scale(0)`, opacity: 0 }
            ], {
                duration: 1000,
                easing: 'ease-out'
            }).onfinish = () => particle.remove();

            document.getElementById('particle-container').appendChild(particle);
        }
    }

    gameOver(reason) {
        this.gameState.gameOver = true;
        this.gameState.isPlaying = false;
        
        this.createExplosionParticles();
        this.showGameOverScreen(reason);
    }

    createExplosionParticles() {
        const particleCount = 60;
        const screenCenter = {
            x: window.innerWidth / 2,
            y: window.innerHeight / 2
        };
        
        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle explosion';
            particle.style.left = screenCenter.x + 'px';
            particle.style.top = screenCenter.y + 'px';

            const angle = Math.random() * Math.PI * 2;
            const distance = Math.random() * 300 + 100;
            const x = Math.cos(angle) * distance;
            const y = Math.sin(angle) * distance;

            particle.animate([
                { transform: 'translate(0, 0) scale(1)', opacity: 1 },
                { transform: `translate(${x}px, ${y}px) scale(0)`, opacity: 0 }
            ], {
                duration: 1500,
                easing: 'ease-out'
            }).onfinish = () => particle.remove();

            document.getElementById('particle-container').appendChild(particle);
        }
    }

    updateScore() {
        document.getElementById('score-value').textContent = this.gameState.score;
    }

    updateSpeed() {
        const speedLevel = Math.floor((this.gameSettings.baseSpeed - this.gameState.speed) / this.gameSettings.speedIncrease) + 1;
        document.getElementById('speed-value').textContent = speedLevel;
    }

    updateLength() {
        document.getElementById('length-value').textContent = this.snake.length;
    }

    resetGame() {
        // Clear existing objects
        if (this.snakeGroup) {
            this.scene.remove(this.snakeGroup);
        }
        
        if (this.foodMesh) {
            this.scene.remove(this.foodMesh);
        }

        // Reset game state
        this.gameState.score = 0;
        this.gameState.speed = this.gameSettings.baseSpeed;
        this.gameState.gameOver = false;
        this.gameState.isPlaying = false;
        this.gameState.isPaused = false;

        // Reset direction
        this.direction = { x: 1, y: 0, z: 0 };
        this.nextDirection = { x: 1, y: 0, z: 0 };

        // Create new game objects
        this.createRealisticSnake();
        this.createFood();

        // Update UI
        this.updateScore();
        this.updateSpeed();
        this.updateLength();
    }

    startGame() {
        this.gameState.isPlaying = true;
        this.gameState.isPaused = false;
        this.hideAllScreens();
        this.showScreen('game-hud');
        this.lastMoveTime = Date.now();
    }

    pauseGame() {
        if (!this.gameState.isPlaying || this.gameState.gameOver) return;
        
        this.gameState.isPaused = !this.gameState.isPaused;
        
        if (this.gameState.isPaused) {
            this.showScreen('pause-screen');
        } else {
            this.hideAllScreens();
            this.showScreen('game-hud');
            this.lastMoveTime = Date.now();
        }
    }

    restartGame() {
        this.resetGame();
        this.startGame();
    }

    showGameOverScreen(reason) {
        document.getElementById('final-score-value').textContent = this.gameState.score;
        document.getElementById('final-length-value').textContent = this.snake.length;
        document.getElementById('game-over-reason').textContent = reason;
        this.hideAllScreens();
        this.showScreen('game-over-screen');
    }

    showScreen(screenId) {
        document.getElementById(screenId).classList.add('active');
    }

    hideScreen(screenId) {
        document.getElementById(screenId).classList.remove('active');
    }

    hideAllScreens() {
        const screens = ['start-screen', 'game-hud', 'game-over-screen', 'pause-screen'];
        screens.forEach(screenId => this.hideScreen(screenId));
    }

    setupEventListeners() {
        document.addEventListener('keydown', (event) => {
            if (event.code === 'Space') {
                event.preventDefault();
                if (!this.gameState.isPlaying && !this.gameState.gameOver) {
                    this.startGame();
                } else if (this.gameState.gameOver) {
                    this.restartGame();
                } else {
                    this.pauseGame();
                }
                return;
            }

            if (!this.gameState.isPlaying || this.gameState.isPaused || this.gameState.gameOver) return;

            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
                event.preventDefault();
            }

            switch (event.code) {
                case 'ArrowUp':
                    if (this.direction.z !== 1) {
                        this.nextDirection = { x: 0, y: 0, z: -1 };
                    }
                    break;
                case 'ArrowDown':
                    if (this.direction.z !== -1) {
                        this.nextDirection = { x: 0, y: 0, z: 1 };
                    }
                    break;
                case 'ArrowLeft':
                    if (this.direction.x !== 1) {
                        this.nextDirection = { x: -1, y: 0, z: 0 };
                    }
                    break;
                case 'ArrowRight':
                    if (this.direction.x !== -1) {
                        this.nextDirection = { x: 1, y: 0, z: 0 };
                    }
                    break;
            }
        });

        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    animate() {
        this.animationId = requestAnimationFrame(() => this.animate());

        // Animate food
        if (this.foodMesh) {
            this.foodMesh.rotation.y += 0.02;
            this.foodMesh.position.y = 1 + Math.sin(Date.now() * 0.003) * 0.2;
        }

        // Update snake movement and animation
        this.updateSnakeMovement();
        this.updateSnakeAnimation();

        // Render scene with fixed camera
        this.renderer.render(this.scene, this.camera);
    }

    destroy() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        if (this.renderer) {
            this.renderer.dispose();
        }
    }
}

// Global functions for HTML buttons
function startGame() {
    if (window.game) {
        window.game.startGame();
    }
}

function restartGame() {
    if (window.game) {
        window.game.restartGame();
    }
}

// Initialize game when page loads
window.addEventListener('load', () => {
    console.log('Initializing Ultra-Realistic Snake 3D...');
    try {
        window.game = new UltraRealisticSnake3D();
        console.log('Ultra-Realistic Snake 3D initialized successfully');
    } catch (error) {
        console.error('Failed to initialize Ultra-Realistic Snake 3D:', error);
    }
});