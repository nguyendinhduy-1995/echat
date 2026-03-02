const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding eChat database...\n');

    // 1. Create workspace
    const workspace = await prisma.workspace.upsert({
        where: { domain: 'emarketer.vn' },
        update: {},
        create: {
            name: 'eMarketer Việt Nam',
            domain: 'emarketer.vn',
        },
    });
    console.log('✅ Workspace:', workspace.name);

    // 2. Hash password
    const hash = await bcrypt.hash('123456', 10);

    // 3. Create users
    const usersData = [
        { email: 'admin@emarketer.vn', displayName: 'Nguyễn Văn An', phone: '0901234567', status: 'ACTIVE' },
        { email: 'huong@emarketer.vn', displayName: 'Trần Thị Hương', phone: '0912345678', status: 'ACTIVE' },
        { email: 'minh@emarketer.vn', displayName: 'Lê Quốc Minh', phone: '0923456789', status: 'ACTIVE' },
        { email: 'linh@emarketer.vn', displayName: 'Phạm Thùy Linh', phone: '0934567890', status: 'ACTIVE' },
        { email: 'duc@emarketer.vn', displayName: 'Hoàng Anh Đức', phone: '0945678901', status: 'ACTIVE' },
        { email: 'mai@emarketer.vn', displayName: 'Vũ Thanh Mai', phone: '0956789012', status: 'ACTIVE' },
        { email: 'tuan@emarketer.vn', displayName: 'Ngô Quang Tuấn', phone: '0967890123', status: 'ACTIVE' },
        { email: 'nga@emarketer.vn', displayName: 'Đỗ Thị Ngà', phone: '0978901234', status: 'ACTIVE' },
        { email: 'khoa@emarketer.vn', displayName: 'Bùi Đăng Khoa', phone: '0989012345', status: 'ACTIVE' },
        { email: 'thao@emarketer.vn', displayName: 'Lý Phương Thảo', phone: '0990123456', status: 'ACTIVE' },
        { email: 'locked@emarketer.vn', displayName: 'Trương Văn Bình', phone: '0900000001', status: 'LOCKED' },
    ];

    const users = [];
    for (const u of usersData) {
        const user = await prisma.user.upsert({
            where: { workspaceId_email: { email: u.email, workspaceId: workspace.id } },
            update: {},
            create: {
                workspaceId: workspace.id,
                email: u.email,
                passwordHash: hash,
                displayName: u.displayName,
                phone: u.phone,
                status: u.status,
            },
        });
        users.push(user);
    }
    console.log(`✅ ${users.length} users created (password: 123456)`);

    // 4. Create departments
    const deptsData = [
        { name: 'Ban Giám đốc', description: 'Lãnh đạo công ty' },
        { name: 'Phòng Kỹ thuật', description: 'Phát triển phần mềm và hạ tầng IT' },
        { name: 'Phòng Marketing', description: 'Truyền thông và quảng cáo' },
        { name: 'Phòng Nhân sự', description: 'Tuyển dụng, đào tạo, phúc lợi' },
        { name: 'Phòng Kinh doanh', description: 'Bán hàng và phát triển khách hàng' },
        { name: 'Phòng Kế toán', description: 'Tài chính, thuế, kế toán' },
    ];

    const depts = [];
    for (const d of deptsData) {
        const dept = await prisma.department.upsert({
            where: { workspaceId_name: { workspaceId: workspace.id, name: d.name } },
            update: {},
            create: { workspaceId: workspace.id, name: d.name, description: d.description },
        });
        depts.push(dept);
    }
    console.log(`✅ ${depts.length} departments created`);

    // 5. Create memberships (assign users to roles + departments)
    const memberData = [
        { user: 0, role: 'ORG_ADMIN', dept: 0 },  // An - admin - Ban GĐ
        { user: 1, role: 'MANAGER', dept: 1 },     // Hương - manager - KT
        { user: 2, role: 'EMPLOYEE', dept: 1 },    // Minh - employee - KT
        { user: 3, role: 'EMPLOYEE', dept: 2 },    // Linh - employee - MKT
        { user: 4, role: 'MANAGER', dept: 4 },     // Đức - manager - KD
        { user: 5, role: 'EMPLOYEE', dept: 2 },    // Mai - employee - MKT
        { user: 6, role: 'EMPLOYEE', dept: 1 },    // Tuấn - employee - KT
        { user: 7, role: 'EMPLOYEE', dept: 3 },    // Ngà - employee - NS
        { user: 8, role: 'EMPLOYEE', dept: 4 },    // Khoa - employee - KD
        { user: 9, role: 'EMPLOYEE', dept: 5 },    // Thảo - employee - KT (kế toán)
        { user: 10, role: 'EMPLOYEE', dept: 3 },   // Bình (locked)
    ];

    for (const m of memberData) {
        await prisma.membership.upsert({
            where: { workspaceId_userId: { workspaceId: workspace.id, userId: users[m.user].id } },
            update: {},
            create: {
                workspaceId: workspace.id,
                userId: users[m.user].id,
                role: m.role,
                departmentId: depts[m.dept].id,
                status: 'ACTIVE',
            },
        });
    }
    console.log('✅ Memberships created');

    // 6. Create conversations (DMs + Groups)
    const convos = [];

    // DM: An <-> Hương
    const dm1 = await prisma.conversation.create({
        data: {
            workspaceId: workspace.id,
            type: 'DM',
            members: {
                create: [
                    { userId: users[0].id, role: 'MEMBER' },
                    { userId: users[1].id, role: 'MEMBER' },
                ],
            },
        },
    });
    convos.push(dm1);

    // DM: An <-> Minh
    const dm2 = await prisma.conversation.create({
        data: {
            workspaceId: workspace.id,
            type: 'DM',
            members: {
                create: [
                    { userId: users[0].id, role: 'MEMBER' },
                    { userId: users[2].id, role: 'MEMBER' },
                ],
            },
        },
    });
    convos.push(dm2);

    // DM: An <-> Linh
    const dm3 = await prisma.conversation.create({
        data: {
            workspaceId: workspace.id,
            type: 'DM',
            members: {
                create: [
                    { userId: users[0].id, role: 'MEMBER' },
                    { userId: users[3].id, role: 'MEMBER' },
                ],
            },
        },
    });
    convos.push(dm3);

    // Group: Phòng Kỹ thuật
    const grp1 = await prisma.conversation.create({
        data: {
            workspaceId: workspace.id,
            type: 'GROUP',
            title: 'Phòng Kỹ thuật',
            members: {
                create: [
                    { userId: users[1].id, role: 'OWNER' },
                    { userId: users[0].id, role: 'ADMIN' },
                    { userId: users[2].id, role: 'MEMBER' },
                    { userId: users[6].id, role: 'MEMBER' },
                ],
            },
        },
    });
    convos.push(grp1);

    // Group: All Hands
    const grp2 = await prisma.conversation.create({
        data: {
            workspaceId: workspace.id,
            type: 'GROUP',
            title: 'Toàn công ty - eMarketer',
            members: {
                create: users.slice(0, 10).map((u, i) => ({
                    userId: u.id,
                    role: i === 0 ? 'OWNER' : 'MEMBER',
                })),
            },
        },
    });
    convos.push(grp2);

    // Group: Marketing Team
    const grp3 = await prisma.conversation.create({
        data: {
            workspaceId: workspace.id,
            type: 'GROUP',
            title: 'Marketing Team 🚀',
            members: {
                create: [
                    { userId: users[3].id, role: 'OWNER' },
                    { userId: users[5].id, role: 'MEMBER' },
                    { userId: users[0].id, role: 'ADMIN' },
                ],
            },
        },
    });
    convos.push(grp3);

    // Group: Dự án mới
    const grp4 = await prisma.conversation.create({
        data: {
            workspaceId: workspace.id,
            type: 'GROUP',
            title: 'Dự án eShop v2.0',
            members: {
                create: [
                    { userId: users[0].id, role: 'OWNER' },
                    { userId: users[1].id, role: 'ADMIN' },
                    { userId: users[2].id, role: 'MEMBER' },
                    { userId: users[4].id, role: 'MEMBER' },
                    { userId: users[8].id, role: 'MEMBER' },
                ],
            },
        },
    });
    convos.push(grp4);

    console.log(`✅ ${convos.length} conversations created (${3} DM + ${4} Groups)`);

    // 7. Create messages
    const msgSets = [
        // DM An <-> Hương
        {
            conv: dm1, msgs: [
                { sender: 0, content: 'Chào Hương, sprint tuần này thế nào rồi?' },
                { sender: 1, content: 'Chào anh An! 80% rồi ạ. Còn 2 task backend nữa' },
                { sender: 0, content: 'Ok tốt. Nhớ review PR của Minh giúp anh nhé' },
                { sender: 1, content: 'Dạ em review xong rồi ạ, có vài comment nhỏ' },
                { sender: 0, content: '👍 Tuyệt vời!' },
                { sender: 1, content: 'Em gửi báo cáo sprint vào email anh nhé' },
                { sender: 0, content: 'Oke, gửi trước 5h chiều nha' },
            ]
        },
        // DM An <-> Minh
        {
            conv: dm2, msgs: [
                { sender: 2, content: 'Anh An ơi, em có thắc mắc về API authentication' },
                { sender: 0, content: 'Nói đi em' },
                { sender: 2, content: 'JWT refresh token nên set thời hạn bao lâu ạ?' },
                { sender: 0, content: 'Refresh token thì 7 ngày là hợp lý. Access token 15 phút' },
                { sender: 2, content: 'Dạ em hiểu rồi. Cảm ơn anh!' },
            ]
        },
        // DM An <-> Linh
        {
            conv: dm3, msgs: [
                { sender: 3, content: 'Anh An ơi, em cần approve budget cho chiến dịch Q2' },
                { sender: 0, content: 'Budget bao nhiêu em?' },
                { sender: 3, content: '50 triệu cho Google Ads + 30 triệu Facebook Ads' },
                { sender: 0, content: 'Gửi anh bản đề xuất chi tiết nhé, anh sẽ duyệt trong ngày' },
                { sender: 3, content: 'Dạ em gửi đến email anh luôn ạ 📧' },
            ]
        },
        // Group: Phòng KT
        {
            conv: grp1, msgs: [
                { sender: 1, content: 'Team ơi, meeting standup 9h sáng mai nhé!' },
                { sender: 2, content: 'Em note rồi chị 👍' },
                { sender: 6, content: 'OK chị. Em có update về module payment' },
                { sender: 1, content: 'Tuấn ơi, demo cho team xem được không?' },
                { sender: 6, content: 'Được ạ, em chuẩn bị slides luôn' },
                { sender: 0, content: 'Tốt lắm! Anh sẽ tham gia meeting luôn' },
                { sender: 1, content: '🎉 Tuyệt! Vậy mọi người chuẩn bị trước nhé' },
            ]
        },
        // Group: All Hands
        {
            conv: grp2, msgs: [
                { sender: 0, content: '📢 Thông báo: Công ty sẽ tổ chức teambuilding ngày 15/3 tại Đà Lạt!' },
                { sender: 3, content: 'Wow! Mong quá 🎉🎉🎉' },
                { sender: 5, content: 'Tuyệt vời ạ! Đà Lạt mát mẻ quá' },
                { sender: 4, content: 'Có đi xe chung không anh?' },
                { sender: 0, content: 'Có! Công ty thuê xe 45 chỗ cho mọi người. Chi tiết HR sẽ gửi email' },
                { sender: 7, content: 'Dạ em sẽ gửi form đăng ký vào chiều nay ạ 📝' },
                { sender: 2, content: '🙌 Quá là hype!' },
                { sender: 9, content: 'Có cần mang laptop không ạ? 😅' },
                { sender: 0, content: 'Không đâu. Teambuilding thôi, không làm việc nhé 😄' },
            ]
        },
        // Group: Marketing
        {
            conv: grp3, msgs: [
                { sender: 3, content: 'Team ơi, campaign "Hè Rực Rỡ" launch ngày 1/4 nhé!' },
                { sender: 5, content: 'Em đã design xong banner rồi chị' },
                { sender: 3, content: 'Đẹp lắm! Post lên nhóm cho mọi người review nhé' },
                { sender: 0, content: 'Budget đã duyệt rồi. Các em triển khai nhé 💪' },
                { sender: 5, content: '🔥 Let\'s gooo!' },
            ]
        },
        // Group: Dự án
        {
            conv: grp4, msgs: [
                { sender: 0, content: '🚀 Kick-off dự án eShop v2.0! Mục tiêu: launch Q3/2026' },
                { sender: 1, content: 'Em đã setup repo và CI/CD rồi anh' },
                { sender: 2, content: 'Database schema xong, PR đang chờ review' },
                { sender: 4, content: 'Bên kinh doanh đã có danh sách yêu cầu từ khách hàng' },
                { sender: 8, content: 'Em đã thu thập 50+ feedback từ existing users' },
                { sender: 0, content: 'Tuyệt vời! Meeting chi tiết thứ 2 tuần tới nhé' },
                { sender: 1, content: 'Sprint 1 sẽ focus vào: Auth, Product catalog, Cart' },
                { sender: 2, content: 'Em handle Auth + Product catalog ạ' },
                { sender: 4, content: 'Bên em sẽ hỗ trợ UAT testing' },
                { sender: 0, content: '💯 Phân công rõ ràng! Mọi người cố gắng nhé' },
            ]
        },
    ];

    let totalMsgs = 0;
    for (const set of msgSets) {
        for (let i = 0; i < set.msgs.length; i++) {
            const m = set.msgs[i];
            await prisma.message.create({
                data: {
                    conversationId: set.conv.id,
                    senderId: users[m.sender].id,
                    type: 'TEXT',
                    content: m.content,
                    createdAt: new Date(Date.now() - (set.msgs.length - i) * 60000 * 3), // 3 min apart
                },
            });
            totalMsgs++;
        }
        // Update conversation updatedAt
        await prisma.conversation.update({
            where: { id: set.conv.id },
            data: { updatedAt: new Date() },
        });
    }
    console.log(`✅ ${totalMsgs} messages created`);

    // 8. Create audit logs
    const auditData = [
        { action: 'LOGIN', entityType: 'User', entityId: users[0].id, actorId: users[0].id },
        { action: 'CREATE', entityType: 'Department', entityId: depts[0].id, actorId: users[0].id },
        { action: 'CREATE', entityType: 'User', entityId: users[1].id, actorId: users[0].id },
        { action: 'UPDATE', entityType: 'User', entityId: users[10].id, actorId: users[0].id, meta: { action: 'Khóa tài khoản' } },
        { action: 'LOGIN', entityType: 'User', entityId: users[1].id, actorId: users[1].id },
        { action: 'CREATE', entityType: 'Conversation', entityId: grp1.id, actorId: users[1].id },
    ];

    for (const a of auditData) {
        await prisma.auditLog.create({
            data: {
                workspaceId: workspace.id,
                actorId: a.actorId,
                action: a.action,
                entityType: a.entityType,
                entityId: a.entityId,
                meta: a.meta || {},
            },
        });
    }
    console.log(`✅ ${auditData.length} audit logs created`);

    console.log('\n🎉 Seed completed!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📧 Login: admin@emarketer.vn');
    console.log('🔑 Password: 123456');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

main()
    .catch(e => { console.error('❌ Seed error:', e); process.exit(1); })
    .finally(() => prisma.$disconnect());
