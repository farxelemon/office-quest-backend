const ngrok = require('ngrok');

(async function() {
  try {
    console.log('🚀 Iniciando ngrok...');
    const url = await ngrok.connect(5000);
    console.log('');
    console.log('🌍 Backend exposto publicamente!');
    console.log('📡 URL pública:', url);
    console.log('');
    console.log('🎯 Próximo passo:');
    console.log('1. Copie este URL:', url);
    console.log('2. Vá para https://app.netlify.com/sites/quiet-mousse-1a65e3/settings/env');
    console.log('3. Edite REACT_APP_API_URL com este URL');
    console.log('4. Faça redeploy no Netlify');
    console.log('');
    console.log('⚠️  Pressione Ctrl+C para parar o túnel');
    
    // Manter o processo vivo
    process.on('SIGINT', async () => {
      console.log('\n🔴 Fechando túnel ngrok...');
      await ngrok.disconnect();
      await ngrok.kill();
      process.exit();
    });
    
  } catch (error) {
    console.error('❌ Erro ao iniciar ngrok:', error);
    process.exit(1);
  }
})();