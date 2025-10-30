const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Conectar à base de dados
const dbPath = path.join(__dirname, 'database', 'office_quest.db');
const db = new sqlite3.Database(dbPath);

console.log('🔍 Verificando utilizadores na base de dados...\n');

// Verificar utilizadores existentes
db.all("SELECT id, name, email, created_at, is_active FROM users", (err, users) => {
    if (err) {
        console.error('❌ Erro ao consultar utilizadores:', err.message);
    } else {
        console.log('👥 Utilizadores encontrados:', users.length);
        
        if (users.length === 0) {
            console.log('\n❌ Nenhum utilizador encontrado na base de dados.');
            console.log('\n💡 Precisa de criar o primeiro utilizador através da página de registo.');
            console.log('   Ou pode usar este script para criar um utilizador de teste:\n');
            
            // Criar utilizador de teste
            const bcrypt = require('bcryptjs');
            const testUser = {
                name: 'João Silva',
                email: 'joao@empresa.com',
                password: 'password123'
            };
            
            bcrypt.hash(testUser.password, 10, (err, hashedPassword) => {
                if (err) {
                    console.error('Erro ao criar hash da password:', err);
                    db.close();
                    return;
                }
                
                db.run(`
                    INSERT INTO users (name, email, password_hash, is_active, created_at)
                    VALUES (?, ?, ?, 1, datetime('now'))
                `, [testUser.name, testUser.email, hashedPassword], function(err) {
                    if (err) {
                        console.error('❌ Erro ao criar utilizador de teste:', err.message);
                    } else {
                        console.log('✅ Utilizador de teste criado com sucesso!');
                        console.log(`   📧 Email: ${testUser.email}`);
                        console.log(`   🔑 Password: ${testUser.password}`);
                        console.log(`   🆔 ID: ${this.lastID}`);
                    }
                    db.close();
                });
            });
        } else {
            console.log('\n📋 Lista de utilizadores:');
            users.forEach(user => {
                const status = user.is_active ? '✅ Ativo' : '❌ Inativo';
                const createdAt = new Date(user.created_at).toLocaleDateString('pt-PT');
                console.log(`  • ID: ${user.id} | ${user.name} (${user.email}) | ${status} | Criado: ${createdAt}`);
            });
            
            console.log('\n💡 Pode fazer login com qualquer um destes utilizadores.');
            console.log('   Se não souber a password, pode criar uma nova conta na página de registo.');
        }
    }
    
    if (users && users.length > 0) {
        db.close();
    }
});