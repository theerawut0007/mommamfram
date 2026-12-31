# คู่มือติดตั้งและโฮสต์ Sunnyvale Farm 3D (Neon + GitHub + Render.com)

ระบบเก็บข้อมูลทั้งหมดถูกปรับปรุงให้ใช้ **Neon PostgreSQL** เป็นฐานข้อมูลหลักผ่าน Express API + WebSocket แล้ว (ไม่ต้องพึ่ง Firebase Firestore และไม่เขียนไฟล์ JSON ลงดิสก์ชั่วคราวของ Render)

## 1. สร้างฐานข้อมูล Neon PostgreSQL
1. สมัคร/เข้าสู่ระบบที่ [neon.tech](https://neon.tech) แล้วกด **Create Project** (แนะนำเลือก Region **Singapore `aws-ap-southeast-1`**)
2. กด **Connect** แล้วคัดลอก **Connection string** (ที่มี `?sslmode=require`) เก็บไว้สำหรับใส่เป็น `DATABASE_URL`
   - เมื่อเซิร์ฟเวอร์เริ่มทำงานครั้งแรก จะสร้างตารางทั้งหมดให้โดยอัตโนมัติ (หรือคัดลอกไฟล์ `src/db/schema.sql` ไปรันใน Neon SQL Editor ก็ได้)

## 2. นำโค้ดขึ้น GitHub
1. กดปุ่มเชื่อมต่อ **GitHub** ในหน้านี้ เพื่อ Push โค้ดทั้งหมดขึ้น Repository ของคุณ
2. ตรวจสอบให้แน่ใจว่าไม่ได้อัปโหลดไฟล์ `.env` ขึ้น GitHub (`.gitignore` ตั้งค่ากันไว้ให้แล้ว)

## 3. โฮสต์บน Render.com
1. เข้าสู่ระบบ [render.com](https://render.com) → **New +** → **Blueprint** (หรือ **Web Service**)
2. เชื่อมต่อ GitHub Repository ของคุณ (ไฟล์ `render.yaml` จะตั้งค่า build/start/health check ให้ทันที)
   - Build Command: `npm install --include=dev && npm run build`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. เพิ่ม **Environment Variables** ใน Render Dashboard:
   - `DATABASE_URL` = *(Connection string จาก Neon)*
   - `NODE_ENV` = `production`
   - `ADMIN_PORTAL_EMAIL` = *(อีเมลแอดมินของคุณ)*
   - `ADMIN_PORTAL_PIN` = *(PIN แอดมิน 6 หลัก)*
   - `ADMIN_PASSCODE` = *(รหัสผ่านเพิ่มเติมสำหรับ Admin Panel)*
   - `GEMINI_API_KEY` = *(ถ้าต้องการฟีเจอร์ AI)*
4. กด **Deploy** แล้วเปิด `https://<your-service>.onrender.com/api/health` จะต้องเห็น:
   ```json
   { "ok": true, "database": "neon" }
   ```

## 4. (ตัวเลือก) ย้ายข้อมูลเดิมจาก `data/farm-server-store.json` เข้า Neon
หากต้องการนำบัญชีผู้เล่น ฟาร์ม เพื่อน และตลาดเดิมเข้าฐานข้อมูล Neon ให้รันบนเครื่องที่มีไฟล์ `.env` ใส่ `DATABASE_URL`:
```bash
npm run db:migrate
```
สคริปต์ทำงานแบบ idempotent รันซ้ำได้ปลอดภัยและจะไม่ทำให้ข้อมูลเดิมซ้ำซ้อน

## ตารางทั้งหมดใน Neon PostgreSQL
- `users` — บัญชีผู้ใช้, รหัสผ่านแฮช scrypt, เซฟฟาร์ม JSONB, กล่องจดหมาย, เพื่อน/บล็อก, สมุดเยี่ยม, NPC
- `friend_requests` — คำขอเป็นเพื่อน
- `chat_messages` — แชทโลก
- `direct_messages` — แชทส่วนตัว 1:1
- `market_listings` — รายการขายตลาดโลก (สินค้า/วัสดุ/ของตกแต่ง)
- `market_payouts` — รายได้ตลาดโลกที่รอผู้ขายกดรับ
- `trades` — การแลกเปลี่ยนไอเท็มระหว่างผู้เล่น
- `audit_logs` — บันทึกการดำเนินการของแอดมิน
- `server_sessions` / `admin_sessions` — เซสชันที่เก็บเฉพาะ SHA-256 hash ของโทเค็น
- `server_config` — ประกาศ, ค่าเศรษฐกิจ, กิจกรรม, โมเดล Studio และข้อมูลระบบกลาง
- `bank_accounts` — ข้อมูลบัญชีธนาคารของผู้เล่นแต่ละคน
