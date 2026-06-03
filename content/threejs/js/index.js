const buildAxis = (src, dst, colorHex, dashed) => {
	let geom = new THREE.Geometry(), mat;

	if (dashed) {
		mat = new THREE.LineDashedMaterial({
			linewidth: 3,
			color: colorHex,
			dashSize: 3,
			gapSize: 3
		});
	} else {
		mat = new THREE.LineBasicMaterial({ linewidth: 3, color: colorHex });
	}

	geom.vertices.push(src.clone());
	geom.vertices.push(dst.clone());
  //geom.computeLineDistances();

	return new THREE.Line(geom, mat, THREE.LineSegments);
}

const buildAxes = (length) => {
		var axes = new THREE.Object3D();
		axes.add(
			buildAxis(
				new THREE.Vector3(0, 0, 0),
				new THREE.Vector3(length, 0, 0),
				0xff0000,
				false
			)
		); // +X
		axes.add(
			buildAxis(
				new THREE.Vector3(0, 0, 0),
				new THREE.Vector3(-length, 0, 0),
				0xff0000,
				true
			)
		); // -X
		axes.add(
			buildAxis(
				new THREE.Vector3(0, 0, 0),
				new THREE.Vector3(0, length, 0),
				0x00ff00,
				false
			)
		); // +Y
		axes.add(
			buildAxis(
				new THREE.Vector3(0, 0, 0),
				new THREE.Vector3(0, -length, 0),
				0x00ff00,
				true
			)
		); // -Y
		axes.add(
			buildAxis(
				new THREE.Vector3(0, 0, 0),
				new THREE.Vector3(0, 0, length),
				0x0000ff,
				false
			)
		); // +Z
		axes.add(
			buildAxis(
				new THREE.Vector3(0, 0, 0),
				new THREE.Vector3(0, 0, -length),
				0x0000ff,
				true
			)
		); // -Z

		return axes;
	}

window.onload = function() {
	let renderer, scene, camera, controls, meshMaterial;
	const aspect = window.innerWidth / window.innerHeight;

	renderer = new THREE.WebGLRenderer({ antialias: true });
	renderer.setClearColor(0x000000, 1);

	document.getElementById('threecontainer').appendChild(renderer.domElement);
	renderer.setSize(window.innerWidth, window.innerHeight);

	scene = new THREE.Scene();

	var sphere = new THREE.Mesh(
		new THREE.SphereGeometry(5), 
		new THREE.MeshBasicMaterial({
			color: 0x4f00ff,
			wireframe: true
		})
	);
	sphere.position.set(0, 0, 20);
	scene.add(sphere);

	var torus = new THREE.Mesh(
		new THREE.TorusGeometry(6, 1.5, 10, 100), 
		new THREE.MeshBasicMaterial({
			color: 0x20a0bf,
			wireframe: true
		})
	);
	torus.position.set(0, 15, 0);
	torus.rotateX(Math.PI / 2);
	scene.add(torus);

	var torusKnot = new THREE.Mesh(
		new THREE.TorusKnotGeometry(5, 1),
		new THREE.MeshBasicMaterial({
			color: 0x2b00ff,
			wireframe: true
		})
	);
	torusKnot.position.set(0, 0, 0);
	scene.add(torusKnot);

	// Add axes
	axes = buildAxes(1000);
	scene.add(axes);

	// We need a camera to look at the scene!
	camera = new THREE.PerspectiveCamera( 45, aspect, 1, 10000 );
	camera.position.set( 25, 25, 25 );
	camera.lookAt(new THREE.Vector3( 0, 0, 0 ));

  controls = new THREE.OrbitControls( camera, renderer.domElement );

	const animate = () => {
    controls.update()
		requestAnimationFrame(animate);
		renderer.render(scene, camera);
	}
	
	animate();
};
