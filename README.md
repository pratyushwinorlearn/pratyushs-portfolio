# PortfolioOS

**Shekhar Pratyush · Interactive engineering portfolio**

[Explore the live portfolio](https://pratyushs-portfolio.vercel.app/) · [Résumé](public/files/resume.pdf) · [GitHub](https://github.com/pratyushwinorlearn) · [LinkedIn](https://www.linkedin.com/in/shekhar-pratyush-445362327)

![Astronaut exploring the lunar surface beneath Earth](docs/screenshots/lunar-world.webp)

PortfolioOS is a personal portfolio built as an explorable lunar station. Visitors can walk across procedural craters, operate a desktop terminal with floating application windows, explore the Chandrayaan-3 landing site and ask an AI assistant about my work.

## Explore the portfolio

| Experience | How to access it |
| --- | --- |
| Immersive station | Press **E** to sit at the desk, then **V** to power on. You can also click the screen or tower button when nearby. On touch, sit with **E**, then tap **OS**. |
| Project quick access | Select **Quick access** or press **K** from the scene |
| Graphics quality | Select **Graphics** or press **O** |
| Photo Mode | Press **P** during gameplay |
| Mobile | Rotate to landscape to explore the scene using touch controls. Tap **Fullscreen** where supported. Quick access also works in portrait. |

Quick access presents the same case studies as the terminal, along with the résumé and professional links. It pauses gameplay and closes back to the original position. No navigation away from the 3D world is required.

![Quick access inside the lunar scene](docs/screenshots/quick-access.webp)

### Portfolio OS

The station's retro CRT runs PortfolioOS. Use the launcher or search to open project case studies, draft a message in Mail, or play Claw Machine. Station Notes saves in your browser, and Mission Album shows photos from your current visit. Use Settings to switch wallpapers.

| Project | Area |
| --- | --- |
| Persona.ai | Conversational AI and technical interviews |
| HateMM | Multimodal learning |
| BlindNav | Assistive computer vision |
| Movie Digger | Information retrieval |
| GLYPH | Emergent communication |
| ReceiptQA | Vision and language |
| Adaptive Combat | Reinforcement learning |
| Portfolio RAG | Retrieval and NLP |
| Project Echo | Speech and automation |

![GLYPH project case study in the floating terminal](docs/screenshots/terminal-study.webp)

### Lunar exploration and photography

The terrain is generated from seeded height samples and impact craters. The visual mesh and Rapier collider share the same triangle topology, and the astronaut's animation follows the sampled ground. The scene includes an original Vikram lander and a terrain-following Pragyan rover driving at approximately 1 cm/s, based on the real mission's typical roving speed. Their position and scale are chosen for the portfolio environment. Earth is intentionally enlarged for the scene.

Photo Mode provides a free or orbital camera, adjustable field of view, depth of field, photographic presets, a composition grid and a temporary local gallery. Photos are rendered locally at native resolution, 1080p, 1440p or 4K. Press **H** to hide the controls and **Enter** to capture.

![Photo Mode controls and the lunar landscape](docs/screenshots/photo-mode.webp)

## Controls

| Input | Gameplay |
| --- | --- |
| WASD / mouse | Move and look |
| Space / Shift | Jump and crouch |
| V | Switch between first and third person, or connect to the terminal while seated at the desk |
| E | Sit, stand, or open the station door |
| F | View the station gallery when nearby |
| K / O | Project quick access and graphics settings |
| P / Esc | Photo Mode and controls menu |

In Photo Mode, use WASD to move, Q/E for vertical movement, right mouse drag to turn, middle drag to pan, the wheel to zoom, Shift/Ctrl to adjust movement speed, R to reset, H to hide controls and Enter to capture. Press P or Escape to return to gameplay.

## Architecture

```mermaid
flowchart LR
    Browser[React + Vite browser client] --> World[React Three Fiber scene]
    World --> Physics[Rapier terrain and character controller]
    World --> Terminal[Projected Portfolio OS]
    World --> Camera[Photo Mode]
    Browser --> Quick[Quick access and graphics preferences]
    Terminal --> Studies[Local project case studies]
    Quick --> Studies
    Terminal --> Chat[Streaming RAG assistant]
    Chat --> API[FastAPI on Render]
    API --> BM25[Markdown corpus and BM25 retrieval]
    API --> LLM[Groq or local Ollama]
```

- **Rendering** uses Three.js and React Three Fiber. Terrain tiles share the collision grid’s vertices and let the game and shadow cameras cull terrain independently. Rocks are instanced, and baked crater shading supplements the real-time Sun shadow map.
- **Motion** uses Rapier kinematic character control, distance-driven walk cycles, idle and seated animations, and terrain-aware foot placement.
- **Applications** load asynchronously. Project images are local WebP assets and demo videos play only when selected.
- **CRT displays** reuse one animated CanvasTexture across the room's TVs and terminal loading transition.
- **Photography** reuses the main scene and renderer with a separate camera and temporary render targets. Downloads stay in the browser.
- **Graphics presets** persist locally and adjust rendering pixel ratio and real-time shadow-map resolution. Auto selects Balanced on touch devices and High on desktop. Low retains baked crater shading while disabling dynamic shadows. Balanced and High reuse room shadow maps out of range and stagger their updates on touch devices.

| Preset | Adaptive pixel ratio range | Dynamic sun shadows |
| --- | --- | --- |
| Low | 0.65–0.9 | Disabled |
| Balanced | 0.8–1.25 | 1024 × 1024 |
| High | 1–1.5 | 2048 × 2048 |

### RAG engineering

The assistant calls a separately hosted FastAPI backend, streams server-sent events to the terminal and supports cancellation. The backend indexes a Markdown corpus with lexical BM25 ranking. This keeps the memory footprint small compared with the original embedding and vector database approach. The local backend supports Groq generation and an optional Ollama workflow.

- [Backend repository](https://github.com/pratyushwinorlearn/portfolio-rag-backend)
- [RAG dashboard repository](https://github.com/pratyushwinorlearn/portfolio-rag-dashboard)

The portfolio frontend uses the deployed API. A local backend can be developed independently using the backend repository.

## Run locally

Requires Node.js and npm.

```sh
git clone https://github.com/pratyushwinorlearn/pratyushs-portfolio.git
cd pratyushs-portfolio
npm ci
npm run dev
```

Open the URL printed by Vite. The desktop terminal and Quick Access work from the same project data.

```sh
node --test test/*.test.js
npm run build
npm run preview
```

The frontend is deployed to Vercel. Tests cover terrain geometry and collision sampling, the astronaut rig and idle stability, rover speed and clearance, desktop window bounds, streaming chat parsing, project asset integrity, photo capture cleanup and graphics presets.

## Asset credits

- Astronaut model by [Antropik](https://sketchfab.com/3d-models/astronaut-482bf87662fd4b378bcb3a2931d59ca3), adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Control room by amogusstrikesback2, Skybox of Constellations by tiunov.se, whiteboard by Reflex_Entertainment and Old Chair by KZNYKN. Their model credits are retained in the scene.
- Vikram and Pragyan are original procedural models inspired by Chandrayaan-3. [ISRO mission details](https://www.isro.gov.in/Chandrayaan3_Details.html) · [Pragyan driving speed](https://www.autocarindia.com/auto-features/chandrayaan-3-five-key-facts-about-the-pragyanmoonrover-429142)
- Project images and experimental results are attributed to their respective repositories within the case studies.

Designed and developed by **Shekhar Pratyush**.
