class RhodeEngine {
  constructor() {
    this.isDragging = false;
    this.previousMouse = { x: 0, y: 0 };
    this.velocity = { x: 0.002, y: 0 };
    this.friction = 0.95;

    this.initWebGL();
    this.setupStudioLights();
    this.loadExtractedModels();
    this.setupInteractionHandlers(); 
    this.loop();
  } 

  initWebGL() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#F4F1EA'); 

    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.set(0, 0, 7.5);
    
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    // ==========================================================================
    // 🎛️ RENDERER SHADOW ACTIVATION
    // ==========================================================================
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Ultra-smooth soft shadows
    
    const container = document.getElementById('canvas-target');
    if (container) container.appendChild(this.renderer.domElement);

    this.sculptureMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#644d10ff'),
      roughness: 0.4,
      metalness: 0.09,
      clearcoat: 0.7,
      clearcoatRoughness: 0.2
    });

    window.addEventListener('resize', () => this.handleResize());
  }

  setupStudioLights() {
    // Soft overall ambient room lighting
    const ambientLight = new THREE.AmbientLight('#ffffff', 0.6);
    this.scene.add(ambientLight);
    
    // ==========================================================================
    // 💡 SHADOW-CASTING STUDIO KEY LIGHT
    // ==========================================================================
    const dirLight = new THREE.DirectionalLight('#ffffff', 1.4);
    dirLight.position.set(5, 8, 5); // Sits high, to the front, and to the right
    
    dirLight.castShadow = true;
    
    // Boost shadow details and map resolution
    dirLight.shadow.mapSize.width = 2048;  
    dirLight.shadow.mapSize.height = 2048; 
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 25;
    
    // Blur shadow edges slightly to make them look expensive and soft
    dirLight.shadow.bias = -0.001;
    dirLight.shadow.radius = 4; 

    this.scene.add(dirLight);
  }

  loadExtractedModels() {
    this.sculptureGroup = new THREE.Group();
    this.scene.add(this.sculptureGroup);

    const loader = new THREE.GLTFLoader();

    const loadMeshFile = (folderName, assignKey, customScale, isDefaultVisible = false, rotationCorrection = { x: 0, y: 0, z: 0 }) => {
      const path = `assets/${folderName}/scene.gltf`;

      loader.load(path, (gltf) => {
        const model = gltf.scene;
        
        model.traverse((child) => { 
          if (child.isMesh) {
            child.material = this.sculptureMaterial;
            child.castShadow = true;     
            child.receiveShadow = true;  
          }
        });
        
        model.scale.set(customScale, customScale, customScale);
        
        // Centers the model geometry so it rotates smoothly on its own center point
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);
        
        // ==========================================================================
        // 🔄 ORIENTATION FIX: Rotates the asset right to face the camera screen
        // ==========================================================================
        model.rotation.x = rotationCorrection.x;
        model.rotation.y = rotationCorrection.y;
        model.rotation.z = rotationCorrection.z;
        
        this[assignKey] = model;
        this[assignKey].visible = isDefaultVisible;
        this.sculptureGroup.add(this[assignKey]);
        console.log(`Oriented and loaded: ${folderName}`);
      }, 
      undefined, 
      (error) => {
        console.error(`Studio Error: Could not load model from path ${path}`, error);
      });
    };

    // ==========================================================================
    // 🛠️ CONFIG LAYER: ADJUST THE Math.PI FRACTIONS TO TILT YOUR MODELS
    // ==========================================================================
    // Math.PI represents a 180° flip. Math.PI / 2 represents a 90° turn.
    
    loadMeshFile('notebook', 'notebookMesh', 0.4, true, { x: 1, y: 0, z: 0 });     
    loadMeshFile('guitar', 'guitarMesh', 5.5, false, { x: -0.7, y: 2.5, z: Math.PI/2 });       
    loadMeshFile('paintbrush', 'paintbrushMesh', 31.5, false, { x: Math.PI/2 / 2, y: 0, z: 0 }); 
    loadMeshFile('whisk', 'whiskMesh', 25.2, false, { x: 0, y: 0, z: 0 });           
    loadMeshFile('laptop', 'laptopMesh', 1.3, false, { x: 0, y: -Math.PI / 4, z: 0 });         
  }

  setupInteractionHandlers() {
    this.toggle = document.getElementById('glazeToggle');
    if (this.toggle) {
      this.toggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        
        const mat = this.sculptureMaterial;
        const bg = this.scene.background;
        
        if (isDark) {
          gsap.to(mat, { roughness: 0.38, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.25, duration: 0.7 });
          gsap.to(mat.color, { r: 0.22, g: 0.22, b: 0.23, duration: 0.7 }); 
          gsap.to(bg, { r: 0.14, g: 0.14, b: 0.15, duration: 0.7 }); 
        } else {
          gsap.to(mat, { roughness: 0.38, metalness: 0.02, clearcoat: 0.4, clearcoatRoughness: 0.2, duration: 0.7 });
          gsap.to(mat.color, { r: 0.89, g: 0.87, b: 0.83, duration: 0.7 }); 
          gsap.to(bg, { r: 0.96, g: 0.95, b: 0.92, duration: 0.7 }); 
        }
      });
    }

    window.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.previousMouse.x = e.clientX;
      this.previousMouse.y = e.clientY;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      const deltaX = e.clientX - this.previousMouse.x;
      const deltaY = e.clientY - this.previousMouse.y;

      this.velocity.x = deltaX * 0.005;
      this.velocity.y = deltaY * 0.005;

      if (this.sculptureGroup) {
        this.sculptureGroup.rotation.y += this.velocity.x;
        this.sculptureGroup.rotation.x += this.velocity.y;
      }

      this.previousMouse.x = e.clientX;
      this.previousMouse.y = e.clientY;
    });

    window.addEventListener('mouseup', () => { this.isDragging = false; });
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    
    if (!this.isDragging) {
      this.velocity.x *= this.friction;
      this.velocity.y *= this.friction;
      
      if (this.sculptureGroup) {
        this.sculptureGroup.rotation.y += this.velocity.x;
        this.sculptureGroup.rotation.x += this.velocity.y;
      }
      if (Math.abs(this.velocity.x) < 0.0005) this.velocity.x = 0.0012;
    }
    
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  runTypewriter(targetElement) {
    if (!targetElement) return;
    const fullText = targetElement.getAttribute('data-text');
    if (!fullText) return;

    targetElement.textContent = ''; 
    let index = 0;
    
    if (window.rhodeTypeTimer) clearInterval(window.rhodeTypeTimer);
    
    window.rhodeTypeTimer = setInterval(() => {
      if (index < fullText.length) {
        targetElement.textContent += fullText.charAt(index);
        index++;
      } else {
        clearInterval(window.rhodeTypeTimer);
      }
    }, 45);
  }

  switchSection(sectionId, element) {
    document.querySelectorAll('.nav-btn').forEach(btn => { btn.classList.remove('active'); });
    if (element) element.classList.add('active');

    document.querySelectorAll('.editorial-card').forEach(card => { card.classList.remove('active'); });
    const activeCard = document.getElementById(`view-${sectionId}`);
    if (activeCard) {
      activeCard.classList.add('active');
      const targetSpan = activeCard.querySelector('.type-target');
      this.runTypewriter(targetSpan);
    }

    let targetMesh = null;
    if (sectionId === 'me') targetMesh = this.notebookMesh;
    else if (sectionId === 'music') targetMesh = this.guitarMesh;
    else if (sectionId === 'art') targetMesh = this.paintbrushMesh;
    else if (sectionId === 'baking') targetMesh = this.whiskMesh;
    else if (sectionId === 'career') targetMesh = this.laptopMesh;

    if (!targetMesh) return;

    this.velocity.x = 0.08; 

    gsap.to(this.sculptureMaterial, {
      roughness: 0.9,       
      duration: 0.25,
      onComplete: () => {
        if (this.notebookMesh) this.notebookMesh.visible = false;
        if (this.guitarMesh) this.guitarMesh.visible = false;
        if (this.paintbrushMesh) this.paintbrushMesh.visible = false;
        if (this.whiskMesh) this.whiskMesh.visible = false;
        if (this.laptopMesh) this.laptopMesh.visible = false;

        targetMesh.visible = true;

        gsap.to(this.sculptureMaterial, {
          roughness: 0.38,
          duration: 0.5,
          ease: "power2.out"
        });
      }
    });
  }

  handleResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.activeRhodeEngine = new RhodeEngine();
  const initialSpan = document.querySelector('#view-me .type-target');
  if (initialSpan) window.activeRhodeEngine.runTypewriter(initialSpan);
});

function switchSection(sectionId, element) {
  if (window.activeRhodeEngine) {
    window.activeRhodeEngine.switchSection(sectionId, element);
  }
}
