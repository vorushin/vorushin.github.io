#!/bin/bash
# Rebuilds js/vendor/three.min.js: three.js r188, tree-shaken to the exports below and minified. Needs npm and the network; the site
# itself has no build step, this runs only when an export is added or three.js is updated.
#   _tools/vendor_three.sh [version]        (default 0.188.0)
set -euo pipefail
V=${1:-0.188.0}; OUT="$(cd "$(dirname "$0")/.." && pwd)/js/vendor"; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; cd "$W"
npm init -y >/dev/null; npm i "three@$V" esbuild --no-audit --no-fund >/dev/null
cat > entry.js <<'JS'
export {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Object3D, Group, Mesh, SkinnedMesh, InstancedMesh, Points, Bone, Skeleton, Sprite,
  BufferGeometry, InstancedBufferGeometry, BufferAttribute, Float32BufferAttribute, InstancedBufferAttribute, InterleavedBuffer, InterleavedBufferAttribute,
  BoxGeometry, PlaneGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, IcosahedronGeometry, CircleGeometry, RingGeometry, TorusGeometry, TubeGeometry, LatheGeometry, ExtrudeGeometry, ShapeGeometry, CapsuleGeometry,
  Shape, Path, Curve, CatmullRomCurve3, QuadraticBezierCurve3, CubicBezierCurve3, LineCurve3, CurvePath,
  MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, MeshDepthMaterial, MeshDistanceMaterial, ShaderMaterial, RawShaderMaterial, PointsMaterial, SpriteMaterial,
  ShaderChunk, ShaderLib, UniformsLib, UniformsUtils,
  AmbientLight, HemisphereLight, DirectionalLight, PointLight, SpotLight,
  Texture, CanvasTexture, DataTexture, DepthTexture, TextureLoader, WebGLRenderTarget,
  Vector2, Vector3, Vector4, Matrix3, Matrix4, Quaternion, Euler, Color, Box2, Box3, Sphere, Plane, Ray, Raycaster, Frustum, MathUtils, Clock, Fog, FogExp2,
  DoubleSide, FrontSide, BackSide, NoBlending, NormalBlending, AdditiveBlending, MultiplyBlending, CustomBlending, OneFactor, ZeroFactor, SrcAlphaFactor, OneMinusSrcAlphaFactor, DstColorFactor, SrcColorFactor, OneMinusSrcColorFactor, AddEquation, MaxEquation,
  LinearFilter, NearestFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter, ClampToEdgeWrapping, RepeatWrapping, MirroredRepeatWrapping,
  HalfFloatType, FloatType, UnsignedByteType, UnsignedIntType, UnsignedShortType, UnsignedInt248Type, RGBAFormat, RedFormat, RGFormat, DepthFormat, DepthStencilFormat,
  SRGBColorSpace, LinearSRGBColorSpace, NoColorSpace, NoToneMapping, ACESFilmicToneMapping, AgXToneMapping, NeutralToneMapping,
  PCFShadowMap, PCFSoftShadowMap, VSMShadowMap, BasicShadowMap, StaticDrawUsage, DynamicDrawUsage, AlwaysDepth, LessEqualDepth, EqualDepth, REVISION
} from 'three';
export { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
JS
npx esbuild entry.js --bundle --format=esm --minify --target=es2020 --legal-comments=none --banner:js="/* three.js $V (https://threejs.org), tree-shaken. Copyright 2010-2026 three.js authors, MIT License: see three.LICENSE.txt */" --outfile="$OUT/three.min.js"
cp node_modules/three/LICENSE "$OUT/three.LICENSE.txt"; ls -la "$OUT"
