const { withProjectBuildGradle } = require('expo/config-plugins');

function withFirebaseBom(config, { bom }) {
  return withProjectBuildGradle(config, config => {
    const entry = `set('react-native', [versions: [firebase: [bom: '${bom}']]])`;

    if (config.modResults.language !== 'groovy') {
      throw new Error('A configuração de Firebase para Android espera um build.gradle Groovy.');
    }

    if (!config.modResults.contents.includes(entry)) {
      config.modResults.contents += `\nproject.ext {\n  ${entry}\n}\n`;
    }

    return config;
  });
}

module.exports = withFirebaseBom;
