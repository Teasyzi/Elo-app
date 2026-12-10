const { withAppBuildGradle } = require('expo/config-plugins');

function withLocalReleaseSigning(config) {
  return withAppBuildGradle(config, config => {
    if (config.modResults.language !== 'groovy') {
      throw new Error('A assinatura local do APK espera um app/build.gradle Groovy.');
    }

    let { contents } = config.modResults;

    const generatedAndroidBlock = 'android {\n';
    if (!contents.includes("buildStagingDirectory rootProject.file('../.elo-apk-cxx')")) {
      if (!contents.includes(generatedAndroidBlock)) {
        throw new Error('Não encontrei o bloco Android gerado pelo Expo.');
      }

      contents = contents.replace(
        generatedAndroidBlock,
        `${generatedAndroidBlock}    externalNativeBuild { cmake { buildStagingDirectory rootProject.file('../.elo-apk-cxx') } }\n`
      );
    }

    const generatedDefaultConfig = '    defaultConfig {\n';
    if (!contents.includes("arguments '-DCMAKE_OBJECT_PATH_MAX=250'")) {
      if (!contents.includes(generatedDefaultConfig)) {
        throw new Error('Não encontrei o bloco defaultConfig gerado pelo Expo.');
      }

      contents = contents.replace(
        generatedDefaultConfig,
        `${generatedDefaultConfig}        externalNativeBuild { cmake { arguments '-DCMAKE_OBJECT_PATH_MAX=250' } }\n`
      );
    }

    if (!contents.includes('        eloTest {')) {
      const generatedSigningConfigs = '    signingConfigs {\n        debug {\n';
      const localSigning = [
        '    signingConfigs {',
        '        eloTest {',
        '            def props = new Properties()',
        "            def folder = rootProject.file('../../android')",
        "            new File(folder, 'keystore.properties').withInputStream { props.load(it) }",
        "            storeFile new File(folder, props['storeFile'])",
        "            storePassword props['storePassword']",
        "            keyAlias props['keyAlias']",
        "            keyPassword props['keyPassword']",
        '        }',
        '    }',
        '',
      ].join('\n');

      if (!contents.includes(generatedSigningConfigs)) {
        throw new Error('Não encontrei o bloco signingConfigs gerado pelo Expo.');
      }

      contents = contents.replace(generatedSigningConfigs, localSigning + generatedSigningConfigs);
    }

    const releaseStart = contents.indexOf('        release {\n');
    const releaseContents = contents.slice(releaseStart);
    const releaseDebugSigning = '            signingConfig signingConfigs.debug\n';
    if (releaseStart === -1) {
      throw new Error('Não encontrei o bloco release gerado pelo Expo.');
    }

    if (!releaseContents.includes('signingConfig signingConfigs.eloTest')) {
      if (!releaseContents.includes(releaseDebugSigning)) {
        throw new Error('Não encontrei a assinatura release de desenvolvimento gerada pelo Expo.');
      }

      contents = contents.slice(0, releaseStart) + releaseContents.replace(
        releaseDebugSigning,
        '            signingConfig signingConfigs.eloTest\n'
      );
    }

    config.modResults.contents = contents;
    return config;
  });
}

module.exports = withLocalReleaseSigning;
