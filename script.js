import * as THREE from 'three';

const canvas = document.querySelector('#coin-canvas');
const stage = document.querySelector('#coin-stage');
const headsInput = document.querySelector('#heads-option');
const tailsInput = document.querySelector('#tails-option');
const tossButton = document.querySelector('#toss-btn');
const buttonLabel = document.querySelector('#button-label');
const resultPanel = document.querySelector('#result-section');
const resultValue = document.querySelector('#result-value');
const stageCaption = document.querySelector('#stage-caption');
const webglMessage = document.querySelector('#webgl-message');
const themeToggle = document.querySelector('#theme-toggle');
const themeLabel = document.querySelector('#theme-label');
const themeColor = document.querySelector('meta[name="theme-color"]');
const installAppButton = document.querySelector('#install-app');
let deferredInstallPrompt = null;
const counts = {
    heads: document.querySelector('#heads-count'),
    tails: document.querySelector('#tails-count'),
    total: document.querySelector('#total-tosses')
};

const storageKey = 'coinTossStats';
const coinThickness = 0.13;
const coinRadius = 0.92;
let stats = { heads: 0, tails: 0 };
let tossAnimation = null;
let landedPose = null;
let faceTextures;
let renderer;
let coin;
let coinBody;

function readStats() {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && Number.isFinite(saved.heads) && Number.isFinite(saved.tails)) {
            stats = { heads: saved.heads, tails: saved.tails };
        }
    } catch {
        stats = { heads: 0, tails: 0 };
    }
    updateStats();
}

function updateStats() {
    counts.heads.textContent = stats.heads;
    counts.tails.textContent = stats.tails;
    counts.total.textContent = stats.heads + stats.tails;
}

function makeFaceTexture(label, side) {
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 512;
    faceCanvas.height = 512;
    const context = faceCanvas.getContext('2d');
    const isHeads = side === 'heads';
    const background = context.createRadialGradient(205, 170, 15, 256, 256, 360);
    background.addColorStop(0, isHeads ? '#fff2bd' : '#f8f8f3');
    background.addColorStop(.58, isHeads ? '#e4b54e' : '#c9ccc9');
    background.addColorStop(1, isHeads ? '#98631b' : '#727a7c');
    context.fillStyle = background;
    context.fillRect(0, 0, 512, 512);

    const ink = isHeads ? '#8a5d19' : '#566064';
    context.strokeStyle = ink;
    context.globalAlpha = .68;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(256, 256, 215, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = .32;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(256, 256, 198, 0, Math.PI * 2);
    context.stroke();

    context.globalAlpha = .82;
    context.fillStyle = ink;
    context.font = '500 29px monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(isHeads ? 'THE CHOICE IS YOURS' : 'TRUST THE MOMENT', 256, 171);
    context.font = '500 20px monospace';
    context.fillText(isHeads ? '✦' : '✧', 256, 224);

    context.globalAlpha = 1;
    context.font = `700 ${label.length > 14 ? 37 : label.length > 9 ? 45 : 56}px Arial, sans-serif`;
    context.fillText(label.toLocaleUpperCase(), 256, 281, 340);
    context.globalAlpha = .82;
    context.font = '500 22px monospace';
    context.fillText(isHeads ? 'HEADS' : 'TAILS', 256, 347);

    const texture = new THREE.CanvasTexture(faceCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

function updateFaceTextures() {
    if (!faceTextures || !coin) return;
    for (const [side, materialIndex, input] of [
        ['heads', 1, headsInput],
        ['tails', 2, tailsInput]
    ]) {
        faceTextures[side].dispose();
        faceTextures[side] = makeFaceTexture(input.value.trim() || (side === 'heads' ? 'Heads' : 'Tails'), side);
        faceTextures[side].needsUpdate = true;
        coinBody.material[materialIndex].map = faceTextures[side];
        coinBody.material[materialIndex].needsUpdate = true;
    }
}

function createCoin() {
    faceTextures = {
        heads: makeFaceTexture(headsInput.value, 'heads'),
        tails: makeFaceTexture(tailsInput.value, 'tails')
    };
    const materials = [
        new THREE.MeshStandardMaterial({ color: '#b67e25', metalness: .72, roughness: .27 }),
        new THREE.MeshStandardMaterial({ map: faceTextures.heads, metalness: .52, roughness: .32 }),
        new THREE.MeshStandardMaterial({ map: faceTextures.tails, metalness: .45, roughness: .34 })
    ];
    coinBody = new THREE.Mesh(
        new THREE.CylinderGeometry(coinRadius, coinRadius, coinThickness, 112, 1, false),
        materials
    );
    coinBody.castShadow = true;
    coinBody.receiveShadow = true;

    const group = new THREE.Group();
    group.add(coinBody);
    const goldRim = new THREE.MeshStandardMaterial({ color: '#ffe09a', metalness: .84, roughness: .2 });
    const silverRim = new THREE.MeshStandardMaterial({ color: '#f0f3f1', metalness: .8, roughness: .22 });
    for (const [y, material] of [[coinThickness / 2 + .004, goldRim], [-coinThickness / 2 - .004, silverRim]]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(coinRadius * .94, .018, 8, 112), material);
        rim.position.y = y;
        rim.rotation.x = Math.PI / 2;
        group.add(rim);
    }
    group.rotation.set(Math.PI / 2, -.24, -.1);
    group.position.y = .08;
    return group;
}

function resizeScene(camera) {
    const bounds = stage.getBoundingClientRect();
    const width = Math.max(1, bounds.width);
    const height = Math.max(1, bounds.height);
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}

function initScene() {
    try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.18;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(33, 1, .1, 50);
        camera.position.set(0, .12, 5.3);
        camera.lookAt(0, 0, 0);
        scene.add(new THREE.HemisphereLight('#fff8e6', '#656c59', 2.1));

        const keyLight = new THREE.DirectionalLight('#fff0c7', 4.2);
        keyLight.position.set(-3.2, 4.5, 5);
        keyLight.castShadow = true;
        scene.add(keyLight);
        const fillLight = new THREE.DirectionalLight('#d7e8ff', 2.3);
        fillLight.position.set(3.5, 1.5, 3);
        scene.add(fillLight);
        const edgeLight = new THREE.PointLight('#d8e999', 21, 8);
        edgeLight.position.set(-2, -1.4, -2.5);
        scene.add(edgeLight);

        const shadowCanvas = document.createElement('canvas');
        shadowCanvas.width = 256;
        shadowCanvas.height = 128;
        const shadowContext = shadowCanvas.getContext('2d');
        const shadowGradient = shadowContext.createRadialGradient(128, 64, 5, 128, 64, 64);
        shadowGradient.addColorStop(0, 'rgba(32,35,29,.26)');
        shadowGradient.addColorStop(1, 'rgba(32,35,29,0)');
        shadowContext.fillStyle = shadowGradient;
        shadowContext.fillRect(0, 0, 256, 128);
        const shadow = new THREE.Mesh(
            new THREE.PlaneGeometry(2.5, 1.25),
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = -1.22;
        scene.add(shadow);

        coin = createCoin();
        scene.add(coin);
        resizeScene(camera);
        const clock = new THREE.Clock();

        function render() {
            const elapsed = clock.getElapsedTime();
            if (tossAnimation) {
                const progress = Math.min((performance.now() - tossAnimation.startedAt) / tossAnimation.duration, 1);
                const eased = 1 - (1 - progress) ** 3;
                coin.rotation.x = tossAnimation.startX + tossAnimation.spinX * eased;
                coin.rotation.y = tossAnimation.startY + tossAnimation.spinY * eased;
                coin.rotation.z = tossAnimation.startZ + tossAnimation.spinZ * eased;
                coin.position.y = .08 + Math.sin(progress * Math.PI) * 1.22;
                if (progress === 1) finishToss();
            } else if (!landedPose) {
                coin.rotation.x = Math.PI / 2 + Math.sin(elapsed * .8) * .07;
                coin.rotation.y = Math.sin(elapsed * .56) * .25;
                coin.rotation.z = Math.cos(elapsed * .42) * .045;
                coin.position.y = .08 + Math.sin(elapsed * 1.2) * .035;
            }
            renderer.render(scene, camera);
            requestAnimationFrame(render);
        }

        window.addEventListener('resize', () => resizeScene(camera));
        render();
    } catch (error) {
        console.error('Unable to initialize the 3D coin:', error);
        webglMessage.hidden = false;
    }
}

function startToss() {
    if (tossAnimation) return;
    const isHeads = Math.random() < .5;
    const chosenLabel = (isHeads ? headsInput.value : tailsInput.value).trim() || (isHeads ? 'Heads' : 'Tails');
    const savedStats = { ...stats, [isHeads ? 'heads' : 'tails']: stats[isHeads ? 'heads' : 'tails'] + 1 };
    stats = savedStats;
    try {
        localStorage.setItem(storageKey, JSON.stringify(stats));
    } catch {
        // Keep this toss usable when browser storage is unavailable.
    }
    updateStats();

    if (!coin) {
        tossButton.disabled = true;
        buttonLabel.textContent = 'ONE MOMENT';
        stageCaption.textContent = 'YOUR ANSWER IS';
        resultPanel.hidden = true;
        window.setTimeout(() => {
            tossButton.disabled = false;
            buttonLabel.textContent = 'FLIP AGAIN';
            resultValue.textContent = chosenLabel;
            resultPanel.hidden = false;
        }, 650);
        return;
    }

    const startX = coin.rotation.x;
    const startY = coin.rotation.y;
    const startZ = coin.rotation.z;
    landedPose = null;
    const settledX = isHeads ? Math.PI / 2 : Math.PI * 1.5;
    const extraTurns = 7 + Math.floor(Math.random() * 3);
    tossAnimation = {
        startedAt: performance.now(),
        duration: 2450,
        startX,
        startY,
        startZ,
        spinX: settledX - startX + extraTurns * Math.PI * 2,
        spinY: -startY + (3 + Math.random() * 2) * Math.PI * 2,
        spinZ: -startZ + Math.PI * 6,
        chosenLabel
    };
    tossButton.disabled = true;
    buttonLabel.textContent = 'IN THE AIR';
    stageCaption.textContent = 'LET IT LAND';
    resultPanel.hidden = true;
}

function finishToss() {
    const { chosenLabel } = tossAnimation;
    tossAnimation = null;
    coin.position.y = .08;
    landedPose = { x: coin.rotation.x, y: coin.rotation.y, z: coin.rotation.z };
    tossButton.disabled = false;
    buttonLabel.textContent = 'FLIP AGAIN';
    stageCaption.textContent = 'THAT IS YOUR ANSWER';
    resultValue.textContent = chosenLabel;
    resultPanel.hidden = false;
}

tossButton.addEventListener('click', startToss);
document.querySelector('#again-btn').addEventListener('click', startToss);
document.querySelector('#clear-stats-btn').addEventListener('click', () => {
    stats = { heads: 0, tails: 0 };
    try {
        localStorage.removeItem(storageKey);
    } catch {
        // The on-screen counts are reset even when storage is unavailable.
    }
    updateStats();
});
headsInput.addEventListener('input', updateFaceTextures);
tailsInput.addEventListener('input', updateFaceTextures);
function setTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    themeToggle.setAttribute('aria-checked', String(isDark));
    themeToggle.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} mode`);
    themeLabel.textContent = isDark ? 'DARK' : 'LIGHT';
    themeColor.content = isDark ? '#181b17' : '#f3f2eb';
}

const savedTheme = (() => {
    try {
        return localStorage.getItem('coinTossTheme');
    } catch {
        return null;
    }
})();
setTheme(savedTheme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
themeToggle.addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(theme);
    try {
        localStorage.setItem('coinTossTheme', theme);
    } catch {
        // The current page still changes theme when browser storage is unavailable.
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && document.activeElement.tagName !== 'INPUT') startToss();
});

readStats();
initScene();

const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

if (!isStandalone && isIos) {
    installAppButton.hidden = false;
}

window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installAppButton.hidden = false;
});

installAppButton.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installAppButton.hidden = true;
        return;
    }

    if (isIos) {
        window.alert('To install Heads Up: tap Share, then Add to Home Screen.');
    }
});

window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installAppButton.hidden = true;
});
