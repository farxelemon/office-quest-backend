const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const dbPath = path.join(__dirname, 'database', 'office_quest.db');
const db = new sqlite3.Database(dbPath);

const testUser = {
    name: 'Teste User',
    email: 'teste@officequest.com',
    password: 'teste123'
};

console.log('🔧 Criando utilizador de teste...');

bcrypt.hash(testUser.password, 10, (err, hashedPassword) => {
    if (err) {
        console.error('❌ Erro ao criar hash:', err);
        db.close();
        return;
    }
    
    db.run(`
        INSERT INTO users (name, email, password_hash, is_active, created_at, join_date, total_points, level)
        VALUES (?, ?, ?, 1, datetime('now'), datetime('now'), 0, 1)
    `, [testUser.name, testUser.email, hashedPassword], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                console.log('⚠️  Utilizador já existe!');
            } else {
                console.error('❌ Erro:', err.message);
            }
        } else {
            console.log('✅ Utilizador de teste criado com sucesso!');
            console.log('');
            console.log('🔑 Credenciais de login:');
            console.log(`   📧 Email: ${testUser.email}`);
            console.log(`   🔒 Password: ${testUser.password}`);
            console.log(`   🆔 ID: ${this.lastID}`);
        }
        db.close();
    });
});