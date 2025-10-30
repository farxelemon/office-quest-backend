const databaseService = require('./data/databaseService');

async function resetLoginAttempts(email = null) {
    try {
        console.log('🔓 Resetting login attempts...');

        if (email) {
            // Resetar tentativas para um email específico
            const result = await databaseService.run(`
                DELETE FROM login_attempts 
                WHERE email = ? AND success = 0
            `, [email]);

            console.log(`✅ Reset ${result ? result.changes || 0 : 0} failed attempts for ${email}`);
        } else {
            // Resetar todas as tentativas falhadas
            const result = await databaseService.run(`
                DELETE FROM login_attempts 
                WHERE success = 0
            `);

            console.log(`✅ Reset ${result ? result.changes || 0 : 0} failed login attempts for all users`);
        }

        // Mostrar tentativas restantes usando execute
        try {
            const attempts = await databaseService.execute(`
                SELECT email, COUNT(*) as attempts, MAX(attempted_at) as last_attempt
                FROM login_attempts 
                WHERE success = 0 AND attempted_at > datetime('now', '-15 minutes')
                GROUP BY email
            `);

            if (attempts && attempts.length > 0) {
                console.log('\n📊 Current failed attempts (last 15 minutes):');
                attempts.forEach(attempt => {
                    console.log(`   ${attempt.email}: ${attempt.attempts} attempts (last: ${attempt.last_attempt})`);
                });
            } else {
                console.log('\n✅ No recent failed attempts found');
            }
        } catch (queryError) {
            console.log('\n✅ All failed login attempts have been cleared');
        }

        console.log('\n🎉 Done! You can try logging in again.');

    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

// Obter email do argumento da linha de comando ou resetar tudo
const email = process.argv[2];

if (email) {
    console.log(`🎯 Resetting login attempts for: ${email}`);
} else {
    console.log('🔄 Resetting ALL failed login attempts...');
}

resetLoginAttempts(email);