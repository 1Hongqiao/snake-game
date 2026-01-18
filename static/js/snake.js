// 贪吃蛇游戏

// 音效管理器
class AudioManager {
    constructor() {
        this.enabled = true;
        this.audioContext = null;
    }

    init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.log('Web Audio API 不支持');
            this.enabled = false;
        }
    }

    play(type) {
        if (!this.enabled || !this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        switch (type) {
            case 'eat':
                oscillator.frequency.setValueAtTime(520, this.audioContext.currentTime);
                oscillator.frequency.setValueAtTime(680, this.audioContext.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.2);
                oscillator.start(this.audioContext.currentTime);
                oscillator.stop(this.audioContext.currentTime + 0.2);
                break;
            case 'gameover':
                oscillator.frequency.setValueAtTime(300, this.audioContext.currentTime);
                oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime + 0.2);
                oscillator.frequency.setValueAtTime(100, this.audioContext.currentTime + 0.4);
                gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.6);
                oscillator.start(this.audioContext.currentTime);
                oscillator.stop(this.audioContext.currentTime + 0.6);
                break;
        }
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }
}

// 蛇类
class Snake {
    constructor(gridSize) {
        this.gridSize = gridSize;
        this.reset();
    }

    reset() {
        this.body = [
            { x: 5, y: 10 },
            { x: 4, y: 10 },
            { x: 3, y: 10 }
        ];
        this.direction = 'right';
        this.nextDirection = 'right';
    }

    setDirection(newDirection) {
        const opposites = {
            'up': 'down',
            'down': 'up',
            'left': 'right',
            'right': 'left'
        };

        if (opposites[newDirection] !== this.direction) {
            this.nextDirection = newDirection;
        }
    }

    move() {
        this.direction = this.nextDirection;

        const head = { ...this.body[0] };

        switch (this.direction) {
            case 'up':
                head.y--;
                break;
            case 'down':
                head.y++;
                break;
            case 'left':
                head.x--;
                break;
            case 'right':
                head.x++;
                break;
        }

        this.body.unshift(head);
        return this.body.pop();
    }

    grow(tail) {
        this.body.push(tail);
    }

    getHead() {
        return this.body[0];
    }

    checkSelfCollision() {
        const head = this.getHead();
        return this.body.slice(1).some(segment =>
            segment.x === head.x && segment.y === head.y
        );
    }

    checkWallCollision(gridWidth, gridHeight) {
        const head = this.getHead();
        return head.x < 0 || head.x >= gridWidth || head.y < 0 || head.y >= gridHeight;
    }

    occupies(x, y) {
        return this.body.some(segment => segment.x === x && segment.y === y);
    }
}

// 游戏主类
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.overlay = document.getElementById('overlay');
        this.overlayTitle = document.getElementById('overlayTitle');
        this.overlayMessage = document.getElementById('overlayMessage');
        this.currentScoreEl = document.getElementById('currentScore');
        this.highScoreEl = document.getElementById('highScore');
        this.soundToggle = document.getElementById('soundToggle');
        this.diffButtons = document.querySelectorAll('.diff-btn');

        this.cellSize = 20;
        this.gridWidth = this.canvas.width / this.cellSize;
        this.gridHeight = this.canvas.height / this.cellSize;

        this.snake = new Snake(this.cellSize);
        this.audio = new AudioManager();

        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('snakeHighScore')) || 0;
        this.speed = 100;
        this.gameState = 'idle';
        this.gameLoop = null;

        this.food = null;

        this.init();
    }

    init() {
        this.audio.init();
        this.highScoreEl.textContent = this.highScore;
        this.setupEventListeners();
        this.render();
    }

    setupEventListeners() {
        document.addEventListener('keydown', (e) => this.handleKeydown(e));

        // 触摸滑动手势支持
        this.setupTouchControls();

        // 虚拟方向键支持
        this.setupVirtualControls();

        this.diffButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                if (this.gameState === 'playing') return;

                this.diffButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.speed = parseInt(btn.dataset.speed);
            });
        });

        this.soundToggle.addEventListener('click', () => {
            const enabled = this.audio.toggle();
            this.soundToggle.querySelector('.sound-on').style.display = enabled ? 'inline' : 'none';
            this.soundToggle.querySelector('.sound-off').style.display = enabled ? 'none' : 'inline';
        });
    }

    handleKeydown(e) {
        const keyMap = {
            'ArrowUp': 'up',
            'ArrowDown': 'down',
            'ArrowLeft': 'left',
            'ArrowRight': 'right',
            'w': 'up',
            'W': 'up',
            's': 'down',
            'S': 'down',
            'a': 'left',
            'A': 'left',
            'd': 'right',
            'D': 'right'
        };

        if (keyMap[e.key]) {
            e.preventDefault();
            if (this.gameState === 'playing') {
                this.snake.setDirection(keyMap[e.key]);
            }
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            if (this.gameState === 'idle' || this.gameState === 'gameover') {
                this.start();
            }
        }

        if (e.key === ' ') {
            e.preventDefault();
            if (this.gameState === 'playing') {
                this.pause();
            } else if (this.gameState === 'paused') {
                this.resume();
            }
        }
    }

    start() {
        this.snake.reset();
        this.score = 0;
        this.currentScoreEl.textContent = this.score;
        this.spawnFood();
        this.gameState = 'playing';
        this.overlay.classList.add('hidden');
        this.run();
    }

    pause() {
        this.gameState = 'paused';
        clearInterval(this.gameLoop);
        this.overlayTitle.textContent = '暂停';
        this.overlayMessage.textContent = '按空格键继续';
        this.overlay.classList.remove('hidden');
    }

    resume() {
        this.gameState = 'playing';
        this.overlay.classList.add('hidden');
        this.run();
    }

    run() {
        clearInterval(this.gameLoop);
        this.gameLoop = setInterval(() => this.update(), this.speed);
    }

    update() {
        const tail = this.snake.move();

        if (this.snake.checkWallCollision(this.gridWidth, this.gridHeight) ||
            this.snake.checkSelfCollision()) {
            this.gameOver();
            return;
        }

        const head = this.snake.getHead();
        if (head.x === this.food.x && head.y === this.food.y) {
            this.snake.grow(tail);
            this.score += 10;
            this.currentScoreEl.textContent = this.score;
            this.audio.play('eat');
            this.spawnFood();
        }

        this.render();
    }

    gameOver() {
        clearInterval(this.gameLoop);
        this.gameState = 'gameover';
        this.audio.play('gameover');

        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('snakeHighScore', this.highScore);
            this.highScoreEl.textContent = this.highScore;
        }

        this.overlayTitle.textContent = '游戏结束';
        this.overlayMessage.textContent = `得分: ${this.score} | 按 Enter 重新开始`;
        this.overlay.classList.remove('hidden');
    }

    spawnFood() {
        let x, y;
        do {
            x = Math.floor(Math.random() * this.gridWidth);
            y = Math.floor(Math.random() * this.gridHeight);
        } while (this.snake.occupies(x, y));

        this.food = { x, y };
    }

    render() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.drawGrid();

        if (this.food) {
            this.drawFood();
        }

        this.drawSnake();
    }

    drawGrid() {
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        this.ctx.lineWidth = 1;

        for (let x = 0; x <= this.canvas.width; x += this.cellSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }

        for (let y = 0; y <= this.canvas.height; y += this.cellSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
    }

    drawSnake() {
        this.snake.body.forEach((segment, index) => {
            const x = segment.x * this.cellSize;
            const y = segment.y * this.cellSize;
            const size = this.cellSize - 2;

            if (index === 0) {
                const gradient = this.ctx.createLinearGradient(x, y, x + size, y + size);
                gradient.addColorStop(0, '#00ff88');
                gradient.addColorStop(1, '#00d9ff');
                this.ctx.fillStyle = gradient;
            } else {
                const alpha = 1 - (index / this.snake.body.length) * 0.5;
                this.ctx.fillStyle = `rgba(0, 217, 255, ${alpha})`;
            }

            this.ctx.beginPath();
            this.ctx.roundRect(x + 1, y + 1, size, size, 4);
            this.ctx.fill();
        });
    }

    setupTouchControls() {
        let touchStartX = 0;
        let touchStartY = 0;
        let touchEndX = 0;
        let touchEndY = 0;

        const minSwipeDistance = 30;

        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            touchStartX = e.changedTouches[0].screenX;
            touchStartY = e.changedTouches[0].screenY;

            // 点击画布开始游戏
            if (this.gameState === 'idle' || this.gameState === 'gameover') {
                this.start();
            }
        }, { passive: false });

        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            touchEndX = e.changedTouches[0].screenX;
            touchEndY = e.changedTouches[0].screenY;

            const deltaX = touchEndX - touchStartX;
            const deltaY = touchEndY - touchStartY;

            if (Math.abs(deltaX) < minSwipeDistance && Math.abs(deltaY) < minSwipeDistance) {
                return;
            }

            if (this.gameState === 'playing') {
                if (Math.abs(deltaX) > Math.abs(deltaY)) {
                    // 水平滑动
                    this.snake.setDirection(deltaX > 0 ? 'right' : 'left');
                } else {
                    // 垂直滑动
                    this.snake.setDirection(deltaY > 0 ? 'down' : 'up');
                }
            }
        }, { passive: false });
    }

    setupVirtualControls() {
        const virtualControls = document.getElementById('virtualControls');
        if (!virtualControls) return;

        const buttons = virtualControls.querySelectorAll('.control-btn');
        buttons.forEach(btn => {
            const direction = btn.dataset.direction;
            if (direction) {
                btn.addEventListener('touchstart', (e) => {
                    e.preventDefault();
                    if (this.gameState === 'playing') {
                        this.snake.setDirection(direction);
                    }
                }, { passive: false });

                btn.addEventListener('click', () => {
                    if (this.gameState === 'playing') {
                        this.snake.setDirection(direction);
                    }
                });
            }
        });

        // 移动端开始按钮
        const startBtn = document.getElementById('mobileStartBtn');
        if (startBtn) {
            startBtn.addEventListener('click', () => {
                if (this.gameState === 'idle' || this.gameState === 'gameover') {
                    this.start();
                } else if (this.gameState === 'playing') {
                    this.pause();
                } else if (this.gameState === 'paused') {
                    this.resume();
                }
            });
        }
    }

    drawFood() {
        const x = this.food.x * this.cellSize;
        const y = this.food.y * this.cellSize;
        const size = this.cellSize - 2;
        const centerX = x + this.cellSize / 2;
        const centerY = y + this.cellSize / 2;

        const gradient = this.ctx.createRadialGradient(
            centerX, centerY, 0,
            centerX, centerY, size / 2
        );
        gradient.addColorStop(0, '#ff6b6b');
        gradient.addColorStop(1, '#ee5a5a');

        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, size / 2, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.beginPath();
        this.ctx.arc(centerX - 3, centerY - 3, 3, 0, Math.PI * 2);
        this.ctx.fill();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new Game();
});
