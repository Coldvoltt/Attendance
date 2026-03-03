const fs = require('fs');
const path = require('path');

// Patch onnxruntime-react-native build.gradle to remove Gradle 9 incompatible VersionNumber usage
const gradlePath = path.join(
  __dirname,
  '..',
  'node_modules',
  'onnxruntime-react-native',
  'android',
  'build.gradle'
);

if (fs.existsSync(gradlePath)) {
  let content = fs.readFileSync(gradlePath, 'utf8');

  // Replace the VersionNumber.parse block (not needed for RN >= 0.71)
  const pattern = /if \(VersionNumber\.parse\(REACT_NATIVE_VERSION\).*?\{[^}]*\}/s;
  if (pattern.test(content)) {
    content = content.replace(pattern, '// Patched: VersionNumber removed (not needed for RN >= 0.71)');
    fs.writeFileSync(gradlePath, content);
    console.log('Patched onnxruntime-react-native build.gradle for Gradle 9 compatibility');
  } else {
    console.log('onnxruntime-react-native build.gradle already patched or pattern not found');
  }
} else {
  console.log('onnxruntime-react-native not found, skipping patch');
}
