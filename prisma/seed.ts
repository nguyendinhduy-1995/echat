// Database seed script
// Run: npx ts-node prisma/seed.ts (or tsx prisma/seed.ts)

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding database...\n');

    // 1. Create Workspace
    const workspace = await prisma.workspace.upsert({
        where: { domain: 'demo.echat.vn' },
        update: {},
        create: {
            name: 'Công Ty Demo',
            domain: 'demo.echat.vn',
        },
    });
    console.log('✅ Workspace:', workspace.name);

    // 2. Create Departments
    const departments = [
        { name: 'Ban Giám Đốc', description: 'Ban lãnh đạo công ty' },
        { name: 'Phòng Kỹ Thuật', description: 'Phát triển phần mềm & hạ tầng' },
        { name: 'Phòng Nhân Sự', description: 'Tuyển dụng & quản lý nhân sự' },
        { name: 'Phòng Pháp Chế', description: 'Văn bản pháp lý & tuân thủ' },
        { name: 'Phòng Kinh Doanh', description: 'Bán hàng & phát triển khách hàng' },
    ];

    const deptMap: Record<string, string> = {};
    for (const dept of departments) {
        const d = await prisma.department.upsert({
            where: { workspaceId_name: { workspaceId: workspace.id, name: dept.name } },
            update: {},
            create: { ...dept, workspaceId: workspace.id },
        });
        deptMap[dept.name] = d.id;
        console.log('  📁', dept.name);
    }

    // 3. Create Users
    const passwordHash = await bcrypt.hash('demo1234', 12);

    const usersData = [
        { email: 'admin@demo.echat.vn', displayName: 'Nguyễn Văn Admin', role: 'ORG_ADMIN', dept: 'Ban Giám Đốc' },
        { email: 'manager@demo.echat.vn', displayName: 'Trần Thị Manager', role: 'MANAGER', dept: 'Phòng Kinh Doanh' },
        { email: 'legal@demo.echat.vn', displayName: 'Lê Văn Legal', role: 'LEGAL_HR', dept: 'Phòng Pháp Chế' },
        { email: 'hr@demo.echat.vn', displayName: 'Phạm Thị HR', role: 'LEGAL_HR', dept: 'Phòng Nhân Sự' },
        { email: 'dev1@demo.echat.vn', displayName: 'Hoàng Minh Dev', role: 'EMPLOYEE', dept: 'Phòng Kỹ Thuật' },
        { email: 'dev2@demo.echat.vn', displayName: 'Vũ Thị Dev', role: 'EMPLOYEE', dept: 'Phòng Kỹ Thuật' },
        { email: 'sales1@demo.echat.vn', displayName: 'Đỗ Văn Sales', role: 'EMPLOYEE', dept: 'Phòng Kinh Doanh' },
    ];

    for (const u of usersData) {
        const user = await prisma.user.upsert({
            where: { workspaceId_email: { workspaceId: workspace.id, email: u.email } },
            update: {},
            create: {
                workspaceId: workspace.id,
                email: u.email,
                passwordHash,
                displayName: u.displayName,
                memberships: {
                    create: {
                        workspaceId: workspace.id,
                        role: u.role,
                        departmentId: deptMap[u.dept],
                    },
                },
            },
        });
        console.log('  👤', u.displayName, `(${u.email}) — ${u.role}`);
    }

    console.log('\n✅ Seed complete!');
    console.log('\n📋 Demo credentials:');
    console.log('  Email: admin@demo.echat.vn');
    console.log('  Password: demo1234');
    console.log('  (All users share password: demo1234)');
}

main()
    .catch(e => {
        console.error('❌ Seed failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
