# SecureLab V6 · Owner Decision Register



สถานะเอกสาร **รอการตรวจรับ V6**. คำขอ V6 อนุญาตเฉพาะ architecture work. ยืนยัน Architecture Review และ sign-off ราย Work Package แยกจากการอนุมัตินโยบายเดิม. พร้อมเริ่ม implement = NO.



| ID | Decision | Status | Alternatives | Recommendation | Security / implementation | Blocks |

| --- | --- | --- | --- | --- | --- | --- |

| D01 | Clean environment and WP21 | APPROVED_CURRENT_SCOPE + PROPOSED | Reuse WP21 or new framework | Reuse and requalify in new isolated DB. Owner approves execution and actual DB/storage names before WP22. | No touches to existing volume. Keep smoke and role boundary. | WP22 execution |

| D02 | Academic reference records | NEEDS_OWNER_DECISION | Empty even references or explicit seed | Approve explicit Faculty/IT/Majors and stable aliases. Confirm names/codes/data ownership. | References only, no Students or ClassGroups. | WP23 reference seeding |

| D03 | Room reference catalog and survey | NEEDS_OWNER_DECISION | Empty rooms, unconfigured references, supplied surveyed data | Seed Floor 4 and seven physical codes only when confirmed, label layouts unconfigured. Obtain verified coordinates separately. | Prevents fictitious ready capacity and wrong assignments. | WP23 seed decision, WP29 room readiness |

| D04 | Bootstrap & account activation | NEEDS_OWNER_DECISION | Single-use token / temp password / verified mail / fully active account | Authorize named institutional operator and secure no-echo bootstrap. Use high-entropy one-use delivery via approved out of band channel; define operator permissions and expiry. | No public Admin registration; ownership needs approved delivery. | WP23 bootstrap and WP24 activation |

| D05 | Session duration, duplicate login, credential recovery and password | NEEDS_OWNER_DECISION | Fixed vs idle+absolute; supervised vs verified email recovery; retain vs update complexity | Choose idle/absolute thresholds plus exam reauth flow and institutional staffed recovery; retain approved existing password minimum while proposing common-password policy review. | Revocation must invalidate attempt slots without granting new work time. No unsupported identity proof. | WP24 recovery/session deployment, WP32 exam expiry UX |

| D06 | BP05 provenance while Agent is deferred | NEEDS_OWNER_DECISION | Delay real graded acceptance; authorize separate reduced-assurance pilot; integrate verifier earlier | Preserve fail-closed target. Approve either eligible non-graded transport pilot clearly labeled, production after trusted evidence, or separate documented policy change. | Account-only authentication or server digest never proves machine/file provenance. No successful accepted receipt for blocked target. | WP34 accepted revisions for real exams; WP37 production acceptance |

| D07 | Private storage and durability thresholds | NEEDS_OWNER_DECISION | Private filesystem vs object storage; limits and ACK measurement | Prototype both using isolated workload. Prefer measured adapter and direct durable proof before selecting; benchmark concurrency near D/C/R. | Storage confidentiality, bounded upload, crash recovery and trustworthy receipt. | WP33 store selection; WP34 transport release |

| D08 | Existing prototype and WP21 data | APPROVED_CURRENT_SCOPE + NEEDS_OWNER_DECISION | Keep read-only or separately approve import | Clean DB independent. Retain old prototype and WP21 volume, no automatic import; separately inventory data if any reference alias or legacy record is proposed. | Keeps credentials/mock evidence out, no loss. | Only legacy-import branch and any destructive operation |

| D09 | Retention and legal hold | NEEDS_OWNER_DECISION | Manual freeze or approved category durations/roles | No automated purge before institutional approval; decide status expiry, audit, receipt, file, backup, hold and release owners. | Retention preserves evidence and privacy; delete requires scoped licensed histories. | WP35 purge and WP37 deployment |

| D10 | Future OIDC, Face, Agent, Local authority | DEFERRED | Independent staged integrations or full simultaneous rollout | Revisit original BP01/BP02/BP04–05/BP10 and select institutional providers, Face accommodation and trusted device/sync proofs under later approvals. | No synthetic capability and no split brain. | Future work only; provenance relationship to D06 |

| D11 | Initial password-only and activation/Master separation | APPROVED_CURRENT_SCOPE + PROPOSED | Account required before Master or nullable link | Master may predate Account. Nullable stable FK role-safe; exact student/staff restrictions held. Password-only initial approved; credential handoff mechanism D04. | Prevents public self-enrollment and account role spoofing. | Design ready; implementation still approval gated |

| D12 | Timing policy and revision | APPROVED_EXISTING | Original BP06/06A/07/08/09 vs historical frontend behavior | Keep authoritative clock, C=D+120 inclusive for scheduled, reopen exclusive/no new grace, immutable revisions and ADR-16. | Reject ambiguous durable time; preserve attempt and audit on retry. | Evidence work WP32–34; policy fixed |



### เรื่องที่ต้องยืนยันก่อนงานถัดไป



- อนุมัติ V6 และขอบเขต requalification WP22 บน isolated targets (D01).

- ก่อน WP23 ให้ยืนยัน reference seed, ห้องที่ยังไม่สำรวจ และ bootstrap operator (D02–D04).

- ก่อน WP24 rollout ให้ยืนยันช่องทางส่ง activation, session และ recovery (D04–D05).

- ก่อน real graded submission ให้ยืนยัน provenance boundary และ durability target (D06–D07).

- ก่อนเปิด purge หรือ production ให้ยืนยัน retention, holds และ legal process (D09).



ดู [Decisions สถาปัตยกรรม](docs/architecture/v6/20_ARCHITECTURE_DECISIONS.md) · [Roadmap](docs/architecture/v6/21_IMPLEMENTATION_ROADMAP.md).



## V6.1 decision-by-decision review



| ID | คำถาม | หลักฐานคำสั่งหรือการอนุมัติ | ข้อเสนอ / ทางเลือก / ผลความปลอดภัย | First blocked WP | Actual status |

| --- | --- | --- | --- | --- | --- |

| D01 | อนุมัติใช้ WP21 เดิมเพื่อ requalify บน isolated target ใด | V6 §34 และ V6.1 §§1,14 ให้ตรวจแบบ หยุดก่อน implementation | reuse บน disposable target; alternative คือเลื่อน requalification; เก็บ volume เดิมและตรวจ least privilege | WP22 | Planning scope approved; execution pending |

| D02 | อนุมัติ academic references และ aliases ที่เสนอหรือไม่ | V6 §8 ระบุให้ขอ explicit confirmation | explicit seed ที่ตรวจ version; alternative เริ่มว่างทั้งหมด; ไม่มี Class Groups demo | WP23 seed | Pending |

| D03 | อนุมัติ Floor 4/7 ห้องและ unconfigured layout หรือไม่ | V6 §8 ระบุ proposed catalog; ไม่มี layout ที่ตรวจแล้ว | seed references เท่านั้น; alternative มาเริ่มจาก survey หรือ room list ว่าง; ไม่คิด ready capacity จนมีข้อมูล | WP23 seeding / WP29 readiness | Pending |

| D04 | ใคร bootstrap และส่ง activation อย่างไร อายุ credential เท่าไร | V6 §§9,13 และ V6.1 §1 ระบุ first Admin; delivery mechanism ยังเสนอ | named operator, out-of-band single-use, revocable; alternatives verified email/temp password/fully active; ลด replay และเปิดบัญชีผิดคน | WP23 bootstrap / WP24 activation | Pending mechanism/operator |

| D05 | กำหนด session duration, duplicate login, recovery และ password policy อย่างไร | V6 §§15–16 คง policy เดิมและให้บันทึกค่าที่ยังไม่กำหนด; BP03 เดิม | idle+absolute และ supervised recovery; alternative fixed session or verified email; revoke old attempt scope without adding time | WP24 rollout / WP32 affected | Pending thresholds and recovery |

| D06 | จะใช้ non-graded Pilot ที่แยกชัด หรือรอ trustworthy origin สำหรับ graded อย่างไร | V6.1 §9 สั่ง evaluate และให้ถือ mode เป็น proposal; BP05/BP06A approved | conditionally authorized Pilot; alternatives delay or integrate trusted verifier sooner; unverified origin never produces graded receipt | WP34 release / WP37 graded | Pending, Pilot not authorized |

| D07 | ใช้ private storage แบบใดและกำหนด durability limits อย่างไร | V6 §30 กำหนด private storage; adapter/limits ไม่ได้เลือก | benchmark filesystem/object alternatives and ACK under crash; byte integrity and durability measured | WP33 storage selection | Pending |

| D08 | อนุมัตินำ legacy records ใดหรือเก็บเดิมทั้งหมด | V6 §§10–11 และ V6.1 §14 ให้เก็บ WP21, browser และ files | preserve default; separate read-only inventory/dry run if requesting import; no credential/evidence upgrade | Legacy/import or reset branch only | Preservation approved; import/reset not authorized |

| D09 | ระยะ retention และใครมีสิทธิ์อนุมัติ hold/purge/restore | BP11 approved; V4.1 §ADR-11 duration pending | no automatic purge until scoped institution approval; alternative category lifecycle after review; external checkpoint retention separately reviewed | WP35 purge / WP37 deploy | Pending durations and governance |

| D10 | จะกลับมาเปิด OIDC, Face, Agent, Local authority อย่างไร | V6 §5 และ V6.1 §9 defer; BP01/02/04/05/10 retained | independent phased integration; alternative joint rollout; provider proof, PAD and epoch fencing | WP38–41 only; D06 remains separate | Deferred approved for initial; future rollout not approved |

| D11 | ใช้ nullable Master→Account หรือบังคับสร้าง Account ล่วงหน้า | V6 §12 ระบุ Master may predate activation, V6.1 §6 ให้ยืนยัน relationship | nullable binding and explicit provisioning; alternative precreate pending account; role-safe FK and normalized binding guards | WP26 enables Master pairing; no WP22 blocker | Initial password-only scope approved; mechanism proposed |

| D12 | คง approved timing/revision อย่างไรเมื่อย้ายจาก prototype | BP06/BP06A/BP07/08/09 approved V4.1; V6.1 §§1,9 require preservation | keep approved server timing/immutable revisions; historical 10s alternative excluded by policy; fail closed on ambiguous ACK | WP32–34 implementation evidence, no new policy gate | Approved existing policy; runtime not run |



คำถามและข้อเสนออ้างจาก D01–D12 เดิม. V6.1 มิได้อนุมัติการเปิด Pilot หรือเริ่ม WP22.


### D01 · คำสั่ง WP22

Owner ยอมรับ V6/V6.1 และอนุมัติ requalification บน isolated disposable environment ในหลักการ. Exact-target approval ยังรอยืนยัน. [Environment manifest](SECURELAB_WP22_ENVIRONMENT_MANIFEST.md). ไม่มีการอนุมัติ D02–D10 เพิ่มหรืออนุมัติ WP23.



### D01 · WP22 exact-target closure

Owner ยืนยัน V6/V6.1 และอนุมัติ WP22 เฉพาะ Manifest ที่กำหนด. Requalification ผ่านและหยุด isolated services แล้ว พร้อมให้เจ้าของตรวจรับ WP22. ไม่มีผลอนุมัติต่อ D02–D10 หรือ WP23.
[WP22 closure](SECURELAB_WP22_CLOSURE_REPORT.md).

### WP23 · Decision checkpoints

D02/D03/D04 ยัง PENDING. WP23 แยก application development กับ disposable test targets และขออนุมัติ Audit Hash Chain ตาม ADR-12 ก่อนใช้. ต้องบันทึก explicit WP22 Owner Acceptance ก่อนเริ่ม implement. D04 ordinary-user activation อยู่ใน WP24.
[WP23 decision manifest](SECURELAB_WP23_INITIAL_DATA_DECISION_MANIFEST.md).

### WP23 · Owner authorization 10 ธันวาคม 2569

| Decision | สถานะและขอบเขต |
| --- | --- |
| WP22 Owner Acceptance | YES · ใช้ verified WP22 Foundation เป็น baseline ของ WP23 |
| Exact targets | APPROVED · Clean app และ disposable test ตาม manifests |
| D02 | APPROVED · Faculty 1, Department 1, Majors 5 พร้อม canonical aliases |
| D03 | APPROVED · Floor 4 และ physical rooms 7. ผังและเครื่องจริงรอ WP29 |
| D04 | APPROVED FOR WP23 ONLY · First Admin ผ่าน one-time CLI โดย owner หรือ authorized operator. Actual commissioning ยังรอ operator |
| Audit Hash Chain | APPROVED FOR WP23 · Versioned SHA-256, local genesis และ serialized append |
| WP24 | NOT AUTHORIZED · Ordinary-user activation delivery และ Login ยังต้องอนุมัติแยก |

[WP23 decision manifest](SECURELAB_WP23_INITIAL_DATA_DECISION_MANIFEST.md) · [WP23 closure](SECURELAB_WP23_CLOSURE_REPORT.md).

### WP23.1 · ขอบเขตการอนุมัติ automation

Owner อนุมัติ automated commissioning ของ first Admin คนเดียวเมื่อ DB ยังไม่ bootstrapped. ผู้ดำเนินการใช้เฉพาะ institutional email แบบเต็มที่ Owner อนุมัติโดยตรง. Handoff จำกัดสิทธิ์ Windows operator และ profile เดิม. งาน Login, password rotation policy และ ordinary account activation ยังต้องอนุมัติใน WP24.

[ผล commissioning](SECURELAB_WP23_1_FINAL_COMMISSIONING_REPORT.md).

### WP23.1 · Authorized initial identity

Owner ระบุ admin@itm.kmutnb.ac.th, ADM001, ผู้ดูแลระบบ SecureLab, Active Admin และ Can Provision = true. Commissioning ผ่านและไฟล์ handoff อยู่ใน Windows profile ของ operator. การอนุมัติครั้งนี้ครอบคลุม first Admin เท่านั้น. [หลักฐาน](SECURELAB_WP23_1_FINAL_COMMISSIONING_REPORT.md).

### WP24 · Approved D04/D05

Owner รับรอง WP23/WP23.1. D04 24-hour single-use activation แบบ supervised out-of-band. D05 idle 30 minutes, absolute 12 hours, session เดียว และ supervised 15-minute recovery. Bootstrap recovery ใช้ local operator. Rate limits ในช่วง 15 นาทีคือ 10 failures/account, 60 failures/source และ 20 activation/recovery attempts/source ต่อประเภท. Student/Teacher linkage อยู่ WP26. WP25 ยังไม่อนุมัติ.

[Policy Manifest](SECURELAB_WP24_AUTHENTICATION_POLICY_MANIFEST.md).

### V7 · Implementation authorization

Owner อนุมัติ WP25–WP37 ตาม dependency สำหรับ approved local integration และคงนโยบาย D04/D05 เดิม การอนุมัติครอบคลุมการติดตั้ง migration ที่ผ่าน disposable verification และ protected backup ตามขอบเขตของแต่ละเฟส D06 Real Pilot ยังต้องมีคำตัดสินแยก และ Google, Face, Agent กับ Offline Authority ยัง deferred

[V7 Owner Decision Register](SECURELAB_V7_OWNER_DECISION_REGISTER.md)
