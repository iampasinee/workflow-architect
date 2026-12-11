# SecureLab FE-02.1 · ผลต่อสถาปัตยกรรม Backend

สถานะ ณ 5 ธันวาคม 2569 · Backend ON_HOLD · เอกสารนี้เป็นข้อเสนอสำหรับงานที่ได้รับอนุมัติในอนาคต

## Policy และ Manifest

- ผูก policy กับ `examId` และ version ที่คงรูปเมื่อเริ่มรับไฟล์ เก็บ `questionCount` หนึ่งค่าที่ระดับรอบสอบ และใช้ `(examPolicyVersionId, questionNumber)` สำหรับเงื่อนไขรายข้อ ตรวจว่าเลขข้อเป็นจำนวนเต็มในช่วงและห้ามซ้ำ
- เก็บรายการนามสกุลรอบสอบ กติกาขนาดต่อไฟล์และจำนวนขั้นต่ำรวมใน version เดียวกัน รายการรายข้อสืบทอด global policy หรือจำกัดให้แคบลง โหมด `exact`, `minimum`, `maximum` และค่า unspecified มีผลต่อจำนวนไฟล์รวมในข้อนั้น ส่วน required type quantities เป็นจำนวนขั้นต่ำแยกตามนามสกุล
- ตรวจความขัดแย้งก่อนเผยแพร่ เช่น จำนวนขั้นต่ำแยกชนิดรวมกันเกินเพดานข้อหรือชนิดบังคับอยู่นอก effective policy หน้ากติกา หน้าอัปโหลด และ finalization ต้องอ้าง policy version เดียวกับ attempt
- ให้ manifest เก็บ `attemptId`, `uploadId`, `questionNumber`, version ของไฟล์, ชื่อเดิม, ชื่อส่ง, normalized extension, ขนาด bytes, durable object reference และสถานะ admission ใช้ชื่อส่งเป็น label เวลาเปลี่ยนชื่อ ความสัมพันธ์ยังคงอ้าง ID เดิม เก็บผล compliance และรายการที่ขาดใน submission snapshot เพื่อให้การตรวจย้อนหลังคงผลเดิมเมื่อ version ใหม่ถูกสร้าง
- ข้อมูลเก่าที่ไม่มี policy รายข้อคงกติกาเดิมและแสดงว่าไม่มี compliance รายข้อที่บันทึกไว้ รักษา ID และข้อมูลต้นฉบับเมื่อ migrate กรณีไม่มีหลักฐานพอให้แสดงข้อมูลเท่าที่บันทึกไว้

## Admission, concurrency และ finalization

1. Server ตรวจตัวตนและสิทธิ์กับ roster และ attempt ที่มีผล ตรวจเวลาจาก clock ฝั่ง Server ตรวจเลขข้อ ชื่อเดิม นามสกุล ขนาดจริง และด่านตรวจชนิดข้อมูลของระบบก่อนรับไฟล์ ใช้ content metadata เป็นข้อมูลช่วยตรวจ และส่งไฟล์ให้ระบบ preview แบบอ่านอย่างเดียว
2. ใช้ idempotency key, version check หรือ lock ภายใน transaction สำหรับเพิ่ม ลบ แทนที่ และปิด attempt ตรวจจำนวนจาก manifest เดียวกับที่ commit การแทนที่ใช้จำนวนสุทธิเดิมและคงไฟล์ก่อนหน้าไว้จนกว่าไฟล์ใหม่จะพร้อมและการอ้างอิงใหม่ commit แล้ว การแข่งขันระหว่าง replace สองรายการกับ finalization ต้องมีผลเพียงชุดเดียวและตรวจย้อนหลังได้
3. Manual finalization ตัดสินความครบจาก manifest ที่รับเข้าจริง บันทึก snapshot พร้อมสถานะผล เมื่อหมดเวลา auto submission คงไฟล์พร้อมส่งที่เข้าเงื่อนไขและระบุผล incomplete หากยังขาด การ retry ควรคืนผลเดิมและอ้าง manifest ที่ commit แล้ว
4. คง BP06A ตามที่อนุมัติไว้เดิม คืออนุญาตเวลาได้สูงสุด 120 วินาทีเพื่อให้ transport ของ bytes ที่รับเข้าอย่าง durable และถูกล็อกไว้แล้วเสร็จสิ้น การยอมรับไฟล์ใหม่และการตัดสินความครบเป็นคนละขั้นกับการรอ transport การใช้งาน Frontend ปัจจุบันยังใช้ grace 10 วินาทีของ prototype และ Mock reopening เดิม

การยืนยันสิทธิ์ การล็อก policy และเวลาในเบราว์เซอร์มีไว้ทดสอบ workflow ผล Production security และ BP06A Runtime ของ Backend อยู่ที่ NOT_RUN ส่วนการกำหนดโควตา bytes รวมตาม attempt และรายละเอียดการแปลง historical manifest เป็นประเด็นสำหรับงานออกแบบ Backend ที่ได้รับอนุมัติในอนาคต

รายละเอียดหลักฐาน Frontend อยู่ใน [FE-02.1 Engineering Report](SECURELAB_FE02_1_EXAM_QUESTION_SUBMISSION_POLICY_REPORT.md).
