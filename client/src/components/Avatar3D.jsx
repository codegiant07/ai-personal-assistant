import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useRef, useMemo } from "react";
import * as THREE from "three";

const VISEME_NAMES = [
  "viseme_sil", "viseme_PP", "viseme_FF", "viseme_TH", "viseme_DD",
  "viseme_kk", "viseme_CH", "viseme_SS", "viseme_nn", "viseme_RR",
  "viseme_aa", "viseme_E", "viseme_I", "viseme_O", "viseme_U",
];

function AvatarModel({ viseme, avatarState }) {
  const { scene } = useGLTF("/avatar.glb");
  const { camera } = useThree();
  const meshesRef = useRef([]);
  const currentVisemeRef = useRef("viseme_sil");
  const bonesRef = useRef({});
  const timeRef = useRef(0);
  const cameraSetRef = useRef(false);
  const floatBaseY = useRef(null);
  const stateRef = useRef("idle");

  // Blink
  const blinkTimerRef = useRef(0);
  const nextBlinkRef = useRef(2 + Math.random() * 3);
  const isBlinkingRef = useRef(false);
  const blinkProgressRef = useRef(0);

  // Eye dart
  const eyeDartTimerRef = useRef(0);
  const nextEyeDartRef = useRef(4 + Math.random() * 6);
  const eyeDartActiveRef = useRef(false);
  const eyeDartProgressRef = useRef(0);
  const eyeDartDirRef = useRef({ x: 0, y: 0 });

  // Micro expression
  const microTimerRef = useRef(0);
  const nextMicroRef = useRef(5 + Math.random() * 8);
  const microActiveRef = useRef(false);
  const microProgressRef = useRef(0);
  const microTypeRef = useRef(0);

  useEffect(() => {
    stateRef.current = avatarState || "idle";
  }, [avatarState]);

  useEffect(() => {
    const meshes = [];
    const bones = {};
    scene.traverse((child) => {
      if (child.isMesh && child.morphTargetDictionary && child.morphTargetInfluences) {
        meshes.push(child);
      }
      if (child.isBone) bones[child.name] = child;
    });
    meshesRef.current = meshes;
    bonesRef.current = bones;

    // Arms: relaxed at sides, hands at waist level, slightly forward
    const q = (name, v) => { if (bones[name]) bones[name].quaternion.set(v[0], v[1], v[2], v[3]); };
    q("RightArm",     [ 0.444692,  0.126387,  0.580536, 0.670883]);
    q("RightForeArm", [-0.061306,  0.318831, -0.230174, 0.917421]);
    q("RightHand",    [ 0.065559,  0.117851,  0.045948, 0.989961]);
    q("LeftArm",      [ 0.444692, -0.126387, -0.580536, 0.670883]);
    q("LeftForeArm",  [-0.061306, -0.318831,  0.230174, 0.917421]);
    q("LeftHand",     [ 0.065559, -0.117851, -0.045948, 0.989961]);

    if (bones["Hips"] && floatBaseY.current === null) {
      floatBaseY.current = bones["Hips"].position.y;
    }

    if (bones["Head"] && !cameraSetRef.current) {
      const headPos = new THREE.Vector3();
      bones["Head"].getWorldPosition(headPos);
      const cy = headPos.y - 0.02;
      camera.position.set(0, cy, 1.05);
      camera.lookAt(0, cy - 0.03, 0);
      camera.fov = 28;
      camera.updateProjectionMatrix();
      cameraSetRef.current = true;
    }
  }, [scene, camera]);

  useEffect(() => {
    currentVisemeRef.current = viseme || "viseme_sil";
  }, [viseme]);

  useMemo(() => {
    scene.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.frustumCulled = false;
      const mat = child.material;
      if (!mat) return;
      mat.envMapIntensity = 0.8;
      mat.needsUpdate = true;
      const n = child.name.toLowerCase();
      if (n.includes("head") || n.includes("body") || n.includes("skin")) { mat.roughness = 0.55; mat.metalness = 0.02; }
      if (n.includes("eye") && !n.includes("lash") && !n.includes("brow")) { mat.roughness = 0.05; mat.metalness = 0.15; }
      if (n.includes("glass") || n.includes("lens")) { mat.roughness = 0.15; mat.metalness = 0.85; }
      if (n.includes("hair") || n.includes("lash") || n.includes("brow")) { mat.roughness = 0.75; mat.metalness = 0; }
      if (n.includes("outfit") || n.includes("cloth") || n.includes("shirt")) { mat.roughness = 0.8; mat.metalness = 0; }
    });
  }, [scene]);

  useFrame((_, delta) => {
    const meshes = meshesRef.current;
    const bones = bonesRef.current;
    if (!meshes.length) return;

    timeRef.current += delta;
    const t = timeRef.current;
    const state = stateRef.current;
    const isSpeaking = state === "speaking";
    const isListening = state === "listening";
    const isThinking = state === "thinking";
    const targetViseme = currentVisemeRef.current;
    const lerp = THREE.MathUtils.lerp;
    const ls = 12 * delta;

    // ===== BLINK =====
    blinkTimerRef.current += delta;
    const blinkInterval = isListening ? 4 : isThinking ? 6 : 3 + Math.random() * 3;
    if (blinkTimerRef.current >= nextBlinkRef.current) {
      isBlinkingRef.current = true;
      blinkTimerRef.current = 0;
      nextBlinkRef.current = blinkInterval;
      blinkProgressRef.current = 0;
    }
    if (isBlinkingRef.current) {
      blinkProgressRef.current += delta * 10;
      if (blinkProgressRef.current >= 1) isBlinkingRef.current = false;
    }
    const blinkVal = isBlinkingRef.current
      ? (blinkProgressRef.current < 0.5 ? blinkProgressRef.current * 2 : 2 - blinkProgressRef.current * 2)
      : 0;

    // ===== EYE DART (disabled during listening — eyes stay focused) =====
    eyeDartTimerRef.current += delta;
    if (!isListening && eyeDartTimerRef.current >= nextEyeDartRef.current && !eyeDartActiveRef.current) {
      eyeDartActiveRef.current = true;
      eyeDartTimerRef.current = 0;
      nextEyeDartRef.current = 4 + Math.random() * 7;
      eyeDartProgressRef.current = 0;
      eyeDartDirRef.current = { x: (Math.random() - 0.5) * 0.35, y: (Math.random() - 0.5) * 0.15 };
    }
    let eyeDartX = 0, eyeDartY = 0;
    if (eyeDartActiveRef.current) {
      eyeDartProgressRef.current += delta * 3;
      const p = eyeDartProgressRef.current;
      const env = p < 0.15 ? p / 0.15 : p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
      eyeDartX = eyeDartDirRef.current.x * env;
      eyeDartY = eyeDartDirRef.current.y * env;
      if (p >= 1) eyeDartActiveRef.current = false;
    }

    // ===== MICRO EXPRESSIONS =====
    microTimerRef.current += delta;
    if (microTimerRef.current >= nextMicroRef.current && !microActiveRef.current) {
      microActiveRef.current = true;
      microTimerRef.current = 0;
      nextMicroRef.current = 5 + Math.random() * 10;
      microProgressRef.current = 0;
      microTypeRef.current = Math.floor(Math.random() * 3);
    }
    let microEnv = 0;
    if (microActiveRef.current) {
      microProgressRef.current += delta * 1.5;
      const p = microProgressRef.current;
      microEnv = p < 0.25 ? p / 0.25 : p < 0.6 ? 1 : Math.max(0, 1 - (p - 0.6) / 0.4);
      if (p >= 1) microActiveRef.current = false;
    }

    for (const mesh of meshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;

      // Lip-sync
      for (const name of VISEME_NAMES) {
        const idx = dict[name];
        if (idx === undefined) continue;
        inf[idx] = lerp(inf[idx], name === targetViseme ? 0.75 : 0, ls);
      }

      // Blink
      const blL = dict["eyesClosed"] ?? dict["eyeBlink_L"] ?? dict["eyeBlinkLeft"];
      const blR = dict["eyeBlink_R"] ?? dict["eyeBlinkRight"];
      if (blL !== undefined) inf[blL] = lerp(inf[blL], blinkVal, ls * 1.5);
      if (blR !== undefined) inf[blR] = lerp(inf[blR], blinkVal, ls * 1.5);

      // Eye gaze — state-dependent
      let gazeTargetX = Math.sin(t * 0.15) * 0.04 + eyeDartX;
      let gazeTargetY = Math.sin(t * 0.12 + 1) * 0.03 + eyeDartY;

      if (isListening) {
        // Focused on user — eyes center with tiny drift
        gazeTargetX = Math.sin(t * 0.08) * 0.015;
        gazeTargetY = Math.sin(t * 0.06) * 0.01;
      } else if (isThinking) {
        // Eyes drift upward-left (thinking look)
        gazeTargetX = -0.12 + Math.sin(t * 0.3) * 0.03;
        gazeTargetY = 0.15 + Math.sin(t * 0.2) * 0.02;
      }

      const lkInL = dict["eyeLookInLeft"], lkOutL = dict["eyeLookOutLeft"];
      const lkInR = dict["eyeLookInRight"], lkOutR = dict["eyeLookOutRight"];
      const lkUpL = dict["eyeLookUpLeft"], lkUpR = dict["eyeLookUpRight"];
      const lkDnL = dict["eyeLookDownLeft"], lkDnR = dict["eyeLookDownRight"];

      const gR = Math.max(0, gazeTargetX), gL = Math.max(0, -gazeTargetX);
      const gUp = Math.max(0, gazeTargetY), gDn = Math.max(0, -gazeTargetY);

      if (lkInL !== undefined) inf[lkInL] = lerp(inf[lkInL], gR, ls);
      if (lkOutL !== undefined) inf[lkOutL] = lerp(inf[lkOutL], gL, ls);
      if (lkInR !== undefined) inf[lkInR] = lerp(inf[lkInR], gL, ls);
      if (lkOutR !== undefined) inf[lkOutR] = lerp(inf[lkOutR], gR, ls);
      if (lkUpL !== undefined) inf[lkUpL] = lerp(inf[lkUpL], gUp, ls);
      if (lkUpR !== undefined) inf[lkUpR] = lerp(inf[lkUpR], gUp, ls);
      if (lkDnL !== undefined) inf[lkDnL] = lerp(inf[lkDnL], gDn, ls);
      if (lkDnR !== undefined) inf[lkDnR] = lerp(inf[lkDnR], gDn, ls);

      // Eyebrows — state-dependent
      const browInner = dict["browInnerUp"];
      const browOutL = dict["browOuterUpLeft"], browOutR = dict["browOuterUpRight"];
      const browDnL = dict["browDownLeft"], browDnR = dict["browDownRight"];

      let browRaise = 0.04 + Math.sin(t * 0.3) * 0.02;
      let browFurrow = 0;

      if (isSpeaking) browRaise = 0.18 + Math.sin(t * 2.5) * 0.08;
      if (isListening) browRaise = 0.1 + Math.sin(t * 0.5) * 0.03;
      if (isThinking) { browRaise = 0.06; browFurrow = 0.12 + Math.sin(t * 0.4) * 0.04; }

      if (microActiveRef.current && microTypeRef.current === 0) browRaise += microEnv * 0.2;
      if (microActiveRef.current && microTypeRef.current === 1) browFurrow += microEnv * 0.15;

      if (browInner !== undefined) inf[browInner] = lerp(inf[browInner], browRaise, ls * 0.5);
      if (browOutL !== undefined) inf[browOutL] = lerp(inf[browOutL], browRaise * 0.6, ls * 0.5);
      if (browOutR !== undefined) inf[browOutR] = lerp(inf[browOutR], browRaise * 0.6, ls * 0.5);
      if (browDnL !== undefined) inf[browDnL] = lerp(inf[browDnL], browFurrow, ls * 0.5);
      if (browDnR !== undefined) inf[browDnR] = lerp(inf[browDnR], browFurrow, ls * 0.5);

      // Smile — warmer when listening, subtle when thinking
      const smL = dict["mouthSmileLeft"] ?? dict["mouthSmile_L"];
      const smR = dict["mouthSmileRight"] ?? dict["mouthSmile_R"];
      let smileTarget = 0.12 + Math.sin(t * 0.2) * 0.02;
      if (isSpeaking) smileTarget = 0.06;
      if (isListening) smileTarget = 0.18;
      if (isThinking) smileTarget = 0.04;
      if (smL !== undefined) inf[smL] = lerp(inf[smL], smileTarget, ls * 0.3);
      if (smR !== undefined) inf[smR] = lerp(inf[smR], smileTarget, ls * 0.3);

      // Squint
      const sqL = dict["eyeSquintLeft"], sqR = dict["eyeSquintRight"];
      let squint = (microActiveRef.current && microTypeRef.current === 1) ? microEnv * 0.15 : 0;
      if (isListening) squint += 0.06;
      if (isSpeaking) squint += 0.04;
      if (sqL !== undefined) inf[sqL] = lerp(inf[sqL], squint, ls * 0.4);
      if (sqR !== undefined) inf[sqR] = lerp(inf[sqR], squint, ls * 0.4);

      // Cheek puff micro
      const cheek = dict["cheekPuff"];
      const cheekTarget = (microActiveRef.current && microTypeRef.current === 2) ? microEnv * 0.08 : 0;
      if (cheek !== undefined) inf[cheek] = lerp(inf[cheek], cheekTarget, ls * 0.4);

      // Jaw
      const jaw = dict["jawOpen"];
      if (jaw !== undefined) {
        const jawT = isSpeaking ? 0.04 + Math.sin(t * 4) * 0.02 : 0;
        inf[jaw] = lerp(inf[jaw], jawT, ls);
      }
    }

    // ===== BONE ANIMATIONS — STATE-DRIVEN =====

    // Floating
    if (bones["Hips"] && floatBaseY.current !== null) {
      bones["Hips"].position.y = floatBaseY.current + Math.sin(t * 0.5) * 0.006;
    }

    // Breathing
    const breathX = Math.sin(t * 0.9) * 0.004;
    if (bones["Spine"]) bones["Spine"].rotation.x = breathX * 0.5;
    if (bones["Spine1"]) { bones["Spine1"].rotation.x = breathX; bones["Spine1"].rotation.z = Math.sin(t * 0.9) * 0.003; }
    if (bones["Spine2"]) bones["Spine2"].rotation.x = breathX * 0.7;

    // Head — changes dramatically per state
    if (bones["Head"]) {
      let hy = Math.sin(t * 0.35) * 0.03;
      let hx = Math.sin(t * 0.28) * 0.015;
      let hz = Math.sin(t * 0.22) * 0.008;

      if (isListening) {
        // Slight tilt toward user — attentive
        hx = -0.04 + Math.sin(t * 0.2) * 0.008;
        hy = Math.sin(t * 0.15) * 0.02;
        hz = 0.03 + Math.sin(t * 0.25) * 0.005;
      } else if (isThinking) {
        // Small pause, slight upward look
        hx = -0.03 + Math.sin(t * 0.3) * 0.01;
        hy = 0.05 + Math.sin(t * 0.4) * 0.015;
        hz = Math.sin(t * 0.2) * 0.005;
      } else if (isSpeaking) {
        const spk = 1.8;
        hy = Math.sin(t * 0.4) * 0.045 * spk + Math.sin(t * 1.1) * 0.01;
        hx = Math.sin(t * 0.3) * 0.02 * spk;
        hz = Math.sin(t * 0.25) * 0.012;
      }

      bones["Head"].rotation.y = hy;
      bones["Head"].rotation.x = hx;
      bones["Head"].rotation.z = hz;
    }

    // Neck
    if (bones["Neck"]) {
      let ny = Math.sin(t * 0.18 + 0.5) * 0.012;
      let nx = Math.sin(t * 0.13) * 0.006;
      if (isListening) { ny = Math.sin(t * 0.1) * 0.008; nx = -0.02; }
      bones["Neck"].rotation.y = ny;
      bones["Neck"].rotation.x = nx;
    }
  });

  return <primitive object={scene} position={[0, 0, 0]} />;
}

function SceneLighting({ avatarState }) {
  const isSpeaking = avatarState === "speaking";
  const isListening = avatarState === "listening";

  let accentIntensity = 0.3;
  let accentColor = "#06b6d4";
  if (isSpeaking) { accentIntensity = 1.0; accentColor = "#06b6d4"; }
  if (isListening) { accentIntensity = 0.7; accentColor = "#22c55e"; }

  return (
    <>
      <ambientLight intensity={0.6} color="#e8ecf0" />
      <directionalLight position={[2, 2.5, 3]} intensity={1.3} color="#fff4e6" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <directionalLight position={[-2.5, 1.5, 1.5]} intensity={0.5} color="#d4e5f7" />
      <directionalLight position={[-1.5, 1.2, -2.5]} intensity={0.9} color="#22d3ee" />
      <pointLight position={[0, 0.9, 1.8]} intensity={0.3} color="#e0f2fe" distance={4} />
      <pointLight position={[0, 1.3, 1.2]} intensity={accentIntensity} color={accentColor} distance={5} />
      <spotLight position={[0, 3.5, 0.8]} intensity={0.45} angle={0.45} penumbra={1} color="#ffffff" target-position={[0, 1.6, 0]} />
    </>
  );
}

export default function Avatar3D({ viseme, avatarState }) {
  return (
    <div className="w-full h-full relative overflow-hidden" style={{ background: "linear-gradient(180deg, #020617 0%, #071a2f 50%, #0c1829 100%)" }}>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
        <div
          className="rounded-full blur-3xl opacity-25"
          style={{
            width: "280px",
            height: "280px",
            background: "radial-gradient(circle, #0891b2 0%, #06b6d4 30%, transparent 70%)",
            marginTop: "-30px",
          }}
        />
      </div>

      <Canvas
        className="relative z-10"
        camera={{ position: [0, 1.6, 1.05], fov: 28, near: 0.01, far: 50 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
          pixelRatio: Math.min(window.devicePixelRatio, 2),
        }}
        style={{ background: "transparent" }}
        shadows
      >
        <SceneLighting avatarState={avatarState} />
        <AvatarModel viseme={viseme} avatarState={avatarState} />
      </Canvas>

      {avatarState === "speaking" && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
          <div className="flex gap-[3px] items-end">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="w-[3px] bg-cyan-400/80 rounded-full" style={{ animation: `soundBar 0.4s ease-in-out ${i * 0.07}s infinite alternate` }} />
            ))}
          </div>
        </div>
      )}

      {avatarState === "listening" && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
          <div className="flex gap-1 items-center">
            {[0, 1, 2].map((i) => (
              <div key={i} className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

useGLTF.preload("/avatar.glb");
