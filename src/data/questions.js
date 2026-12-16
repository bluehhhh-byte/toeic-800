// 직접 작성한 Part 5(단문 빈칸 채우기) 스타일 문법 문제 (ETS 문제 미사용).
// 형식: [문장(빈칸은 ______), 보기 4개, 정답 번호(0~3), 유형, 한국어 해설]
const RAW = [
  // 시제
  ['The sales team ______ its quarterly target last month.', ['achieved', 'has achieved', 'will achieve', 'is achieving'], 0, '시제', 'last month는 과거 시점이므로 과거형 achieved가 맞습니다.'],
  ['I have worked at this company ______ 2019.', ['since', 'for', 'during', 'until'], 0, '시제', '2019처럼 특정 시점 앞에는 since를 씁니다. for는 기간(for two years) 앞에 씁니다.'],
  ['By the time you arrive, the meeting ______.', ['will start', 'will have started', 'starts', 'started'], 1, '시제', 'By the time 뒤에 현재형이 오면 주절은 미래완료(will have + 과거분사)입니다.'],
  ['She was writing the report when the power ______ out.', ['went', 'goes', 'has gone', 'is going'], 0, '시제', 'when 뒤에 끊어진 과거 사건이 오므로 과거형 went가 맞습니다.'],
  ['We ______ a new branch in Busan next March.', ['will open', 'opened', 'have opened', 'open'], 0, '시제', 'next March라는 미래 시점에 대한 계획이므로 will open이 맞습니다.'],
  ['The package has not ______ yet, so we are checking the tracking number.', ['arrived', 'arrive', 'arriving', 'arrives'], 0, '시제', 'has not + 과거분사 형태의 현재완료 부정문이므로 arrived가 맞습니다.'],
  ['Mr. Kim ______ in this department since 2015.', ['has worked', 'worked', 'works', 'was working'], 0, '시제', 'since 2015와 함께 과거부터 지금까지의 동작은 현재완료 has worked로 나타냅니다.'],
  ['The printer ______ since yesterday, so please use the one on the second floor.', ['has been broken', 'was broken', 'broke', 'is breaking'], 0, '시제', 'since yesterday는 현재완료와 쓰며, 고장 난 상태가 지금까지 이어지므로 has been broken이 맞습니다.'],

  // 주어-동사 수 일치
  ['The list of guests ______ very long.', ['is', 'are', 'were', 'be'], 0, '수 일치', '주어는 The list(단수)이고 of guests는 수식어구입니다. 따라서 단수 동사 is가 맞습니다.'],
  ['Each of the employees ______ a copy of the handbook.', ['receives', 'receive', 'receiving', 'are receiving'], 0, '수 일치', 'Each of 뒤의 주어는 단수 취급하므로 단수 동사 receives가 맞습니다.'],
  ['Neither the manager nor the staff members ______ aware of the change.', ['was', 'were', 'is', 'be'], 1, '수 일치', 'neither A nor B에서는 가까운 쪽 주어(staff members, 복수)에 동사를 맞춥니다. 따라서 were가 맞습니다.'],
  ['The number of applicants ______ increased this year.', ['has', 'have', 'having', 'are'], 0, '수 일치', 'The number of ~는 단수 주어입니다(the number가 주어). 따라서 has가 맞습니다.'],
  ['A number of applicants ______ waiting in the lobby.', ['are', 'is', 'was', 'be'], 0, '수 일치', 'A number of ~는 복수 취급하므로 are가 맞습니다. (The number of와 구별하세요.)'],

  // 대명사
  ['Please bring ______ own laptop to the training session.', ['your', 'you', 'yours', 'yourself'], 0, '대명사', 'own 앞에는 소유격 대명사가 와야 하므로 your가 맞습니다.'],
  ['Employees should keep ______ desks clean.', ['their', 'they', 'them', 'theirs'], 0, '대명사', 'desks를 꾸미는 소유격 자리이므로 their가 맞습니다.'],
  ['Ms. Lee and I will prepare ______ presentation together.', ['our', 'we', 'us', 'ours'], 0, '대명사', 'presentation을 꾸미는 소유격 자리이므로 our가 맞습니다.'],
  ['Each candidate must bring ______ ID card to the interview.', ['his or her', 'their', 'them', 'they'], 0, '대명사', 'Each candidate는 단수이므로 his or her(소유격)가 맞습니다.'],
  ['Either of the two proposals ______ acceptable to the board.', ['is', 'are', 'were', 'have been'], 0, '대명사', 'Either of 뒤의 복수 명사에도 동사는 단수(is)로 받습니다.'],
  ['Please let me know if ______ need more time to finish the survey.', ['you', 'your', 'yours', 'yourself'], 0, '대명사', 'need의 주어 자리이므로 주격 대명사 you가 맞습니다.'],

  // 전치사
  ['The meeting has been moved ______ Thursday afternoon.', ['to', 'at', 'in', 'on'], 3, '전치사', '요일과 오전·오후 표현 앞에는 전치사 on을 씁니다. (on Thursday afternoon)'],
  ['The package must be delivered ______ 5 p.m.', ['by', 'until', 'during', 'for'], 0, '전치사', '기한(~까지 완료)을 나타낼 때는 by를 씁니다. until은 계속되는 기간을 나타냅니다.'],
  ['Please keep this file ______ a safe place.', ['at', 'in', 'on', 'to'], 1, '전치사', '장소가 공간 안이라는 의미일 때 in a safe place를 씁니다.'],
  ['The workshop will be held ______ the third floor.', ['in', 'on', 'at', 'by'], 1, '전치사', '층(floor)을 나타낼 때는 on the third floor를 씁니다.'],
  ['The flight arrives ______ 9 p.m., so we will have dinner at home.', ['on', 'at', 'in', 'by'], 1, '전치사', '구체적인 시각 앞에는 at을 씁니다.'],
  ['Our office is located ______ the train station, so it is easy to reach.', ['nearby', 'near', 'nearly', 'nearness'], 1, '전치사', 'near는 전치사로 뒤에 명사(the train station)를 바로 받습니다. nearby는 부사/형용사입니다.'],
  ['Sales rose ______ 12 percent during the last quarter.', ['by', 'to', 'for', 'with'], 0, '전치사', '증가·감소의 폭을 나타낼 때는 by를 씁니다(rose by 12 percent).'],
  ['The office will be closed ______ the national holiday on Monday.', ['during', 'while', 'for', 'until'], 0, '전치사', 'the national holiday는 명사이므로 뒤에 명사를 받는 전치사 during이 맞습니다. while은 접속사입니다.'],
  ['The new manager will start ______ the first of March.', ['on', 'in', 'at', 'by'], 0, '전치사', '특정 날짜 앞에는 on을 씁니다.'],
  ['He has worked as a consultant ______ over ten years.', ['for', 'since', 'during', 'while'], 0, '전치사', '기간(over ten years) 앞에는 for를 씁니다. since는 특정 시점 앞에 씁니다.'],

  // 형용사 / 부사
  ['The new manager works very ______.', ['efficient', 'efficiently', 'efficiency', 'efficiencies'], 1, '품사', '동사(works)를 꾸미는 자리이므로 부사 efficiently가 맞습니다.'],
  ['Ms. Park speaks English ______ and confidently.', ['fluent', 'fluently', 'fluency', 'fluid'], 1, '품사', 'speaks를 꾸미는 부사 자리이므로 fluently가 맞습니다.'],
  ['The ______ employees received a bonus for their hard work.', ['dedicated', 'dedication', 'dedicate', 'dedicatedly'], 0, '품사', 'employees를 꾸미는 형용사 자리이므로 dedicated(헌신적인)가 맞습니다.'],
  ['The new phone is ______ lighter than the old model.', ['very', 'much', 'more', 'most'], 1, '품사', '비교급(lighter)을 강조할 때는 much를 씁니다. very는 비교급을 강조하지 못합니다.'],
  ['Prices at the market are ______ higher in winter.', ['slight', 'slightly', 'slightest', 'slighter'], 1, '품사', '비교급 higher를 꾸미는 부사 slightly가 맞습니다.'],
  ['Please ______ read the instructions before using the machine.', ['careful', 'carefully', 'carefulness', 'care'], 1, '품사', 'read를 꾸미는 부사 carefully가 맞습니다.'],
  ['The package was ______ damaged during shipping.', ['badly', 'bad', 'badness', 'worst'], 0, '품사', '과거분사 damaged를 꾸미는 부사 badly가 맞습니다.'],
  ['The new product ______ sold out within a day.', ['quick', 'quickly', 'quickness', 'quicker'], 1, '품사', '동사 sold out을 꾸미는 부사 quickly가 맞습니다.'],
  ['The new manager seems very ______ to the staff.', ['friend', 'friendly', 'friendship', 'friendless'], 1, '품사', 'seems 뒤에는 형용사가 와야 하므로 friendly가 맞습니다.'],

  // 접속사
  ['______ it was raining, the picnic continued as planned.', ['Although', 'Because', 'Unless', 'Since'], 0, '접속사', '비가 왔지만(대조) 계획대로 진행됐다는 의미이므로 Although가 맞습니다.'],
  ['Please call me ______ you arrive at the station.', ['if', 'when', 'unless', 'so that'], 1, '접속사', '도착이 확실한 시점이므로 when이 자연스럽습니다.'],
  ['Please arrive early ______ you want a good seat.', ['unless', 'if', 'though', 'until'], 1, '접속사', '"좋은 자리를 원한다면"이라는 조건 의미이므로 if가 맞습니다. unless는 "~가 아니라면"입니다.'],
  ['The store will close early ______ the storm is severe.', ['if', 'unless', 'though', 'until'], 0, '접속사', '폭풍이 심하다면(조건) 일찍 닫는다는 의미이므로 if가 맞습니다.'],
  ['We need more time ______ the project can be finished properly.', ['so that', 'because of', 'although', 'unless'], 0, '접속사', '목적(제대로 끝내기 위해)을 나타내는 so that이 맞습니다. because of는 전치사입니다.'],
  ['The product is not only affordable ______ durable.', ['but also', 'and also', 'either', 'also'], 0, '접속사', 'not only A but also B(A뿐 아니라 B도)의 짝이 맞습니다.'],
  ['You can pay ______ by card or by cash.', ['either', 'neither', 'both', 'nor'], 0, '접속사', 'either A or B(A 또는 B) 구문입니다.'],

  // 관계사
  ['The employee ______ filed the complaint has been promoted.', ['who', 'which', 'whose', 'whom'], 0, '관계사', '사람 선행사이고 뒤에 동사(filed)가 바로 오므로 주격 관계대명사 who가 맞습니다.'],
  ['The software ______ we bought last year is very useful.', ['which', 'who', 'whose', 'where'], 0, '관계사', '사물 선행사(software)이고 뒤에 목적어가 빠진 절이 오므로 which가 맞습니다.'],
  ['The city ______ the conference is held is famous for its food.', ['where', 'who', 'which', 'whom'], 0, '관계사', '선행사가 장소(city)이고 뒤 절이 완전하므로 관계부사 where가 맞습니다.'],
  ['Ms. Kim, ______ report was praised, will lead the team.', ['whose', 'who', 'which', 'whom'], 0, '관계사', '뒤에 명사(report)가 바로 오므로 소유격 관계대명사 whose가 맞습니다.'],
  ['The day ______ the store opens is Monday.', ['when', 'where', 'who', 'whose'], 0, '관계사', '선행사가 시간(day)이므로 관계부사 when이 맞습니다.'],
  ['The applicant ______ has the most experience will be interviewed first.', ['who', 'which', 'whom', 'whose'], 0, '관계사', '사람 선행사이고 뒤에 동사(has)가 오므로 who가 맞습니다.'],

  // 수동태
  ['The annual report ______ by the finance team last week.', ['was prepared', 'prepared', 'has prepared', 'is preparing'], 0, '수동태', 'last week라는 과거 시점의 수동태이므로 was prepared가 맞습니다.'],
  ['The new building ______ next spring.', ['will be completed', 'completes', 'is completing', 'completed'], 0, '수동태', 'next spring(미래)에 건물이 완성된다는 수동 의미이므로 will be completed가 맞습니다.'],
  ['All orders must ______ before 3 p.m.', ['be placed', 'placed', 'placing', 'place'], 0, '수동태', '주문은 "하게 되는" 대상이므로 조동사 뒤 수동형 be placed가 맞습니다.'],
  ['The package ______ to the wrong address yesterday.', ['was sent', 'sent', 'has sent', 'sending'], 0, '수동태', 'yesterday라는 과거 시점의 수동태이므로 was sent가 맞습니다.'],
  ['Applicants will ______ by email within two weeks.', ['be notified', 'notify', 'notified', 'notifying'], 0, '수동태', '지원자가 통지를 받는 입장이므로 will be notified(수동)가 맞습니다.'],
  ['Visitors are ______ to sign in at the front desk.', ['asked', 'ask', 'asking', 'asks'], 0, '수동태', '방문객은 요청을 받는 입장이므로 are asked(수동)가 맞습니다.'],

  // 조동사
  ['You ______ wear a helmet on the construction site.', ['must', 'might', 'would', 'could'], 0, '조동사', '안전 규칙처럼 반드시 해야 하는 의무를 나타내는 must가 맞습니다.'],
  ['The meeting ______ be postponed, so please check the schedule again.', ['might', 'must', 'shall', 'did'], 0, '조동사', '연기될 "가능성"을 말하므로 might가 맞습니다. must는 확실한 추론입니다.'],
  ['You ______ not park in this area; the spaces are reserved.', ['must', 'might', 'would', 'could'], 0, '조동사', 'must not은 금지(~하면 안 된다)를 나타냅니다.'],
  ['I ______ like to reserve a table for four, please.', ['would', 'will', 'did', 'have'], 0, '조동사', '정중하게 요청할 때는 would like to를 씁니다.'],
  ['Applicants ______ submit a resume and a cover letter.', ['should', 'would', 'were', 'did'], 0, '조동사', '권고·요구를 나타내는 should가 맞습니다.'],

  // 준동사 (to부정사 / 동명사)
  ['We look forward to ______ you at the conference.', ['meet', 'meeting', 'met', 'to meet'], 1, '준동사', 'look forward to는 전치사 to이므로 뒤에 동명사 meeting이 옵니다.'],
  ['The manager decided ______ the project immediately.', ['to start', 'starting', 'start', 'started'], 0, '준동사', 'decide 뒤에는 to부정사 목적어가 옵니다.'],
  ['Please remember ______ the door when you leave.', ['to lock', 'locking', 'lock', 'locked'], 0, '준동사', 'remember to + 동사원형은 "잊지 말고 ~할 것"이라는 의미입니다.'],
  ['She avoided ______ questions about the budget.', ['answering', 'to answer', 'answer', 'answered'], 0, '준동사', 'avoid 뒤에는 동명사가 옵니다.'],
  ['The company is considering ______ a new office in London.', ['opening', 'to open', 'open', 'opened'], 0, '준동사', 'consider 뒤에는 동명사가 옵니다.'],
  ['Ms. Lee is responsible for ______ the monthly reports.', ['preparing', 'to prepare', 'prepared', 'prepare'], 0, '준동사', 'for 같은 전치사 뒤에는 동명사가 옵니다.'],

  // 비교급 / 최상급
  ['This model is ______ than the previous one and costs less.', ['faster', 'fastest', 'more fast', 'the faster'], 0, '비교', '비교 대상이 있는 비교급 형태 faster가 맞습니다.'],
  ['Our sales this quarter were the ______ in five years.', ['highest', 'higher', 'high', 'most high'], 0, '비교', 'the + 최상급 + in 기간 구문입니다.'],
  ['The second option is ______ expensive as the first.', ['not as', 'as', 'more', 'no'], 0, '비교', 'not as ~ as(~만큼 ~하지 않은)의 원급 비교입니다.'],
  ['The more you practice, ______ you will become.', ['the better', 'better', 'the best', 'good'], 0, '비교', 'The 비교급 ~, the 비교급 ~(~할수록 더 ~하다) 구문입니다.'],
  ['The new office is ______ spacious than the old one.', ['more', 'most', 'much', 'very'], 0, '비교', '비교급 than과 함께 쓰는 more spacious가 맞습니다.'],

  // 어휘 / 연어
  ['Please ______ the attached invoice and return it by Friday.', ['confirm', 'confuse', 'convince', 'confess'], 0, '어휘', '청구서의 내용을 확인한다는 의미이므로 confirm이 맞습니다.'],
  ['The company decided to ______ its prices because of rising costs.', ['raise', 'rise', 'arise', 'arouse'], 0, '어휘', '목적어(its prices)를 가지는 타동사 raise(올리다)가 맞습니다. rise는 자동사입니다.'],
  ['Sales ______ sharply after the advertising campaign.', ['rose', 'raised', 'risen', 'rising'], 0, '어휘', '목적어 없이 자동사로 쓰이는 rose(올랐다)가 맞습니다.'],
  ['The meeting was ______ until next Monday.', ['postponed', 'postponing', 'postpone', 'postpones'], 0, '어휘', 'was 뒤에는 과거분사 수동 형태 postponed(연기되었다)가 맞습니다.'],
  ['We are ______ to inform you that your order has shipped.', ['pleased', 'pleasing', 'pleasure', 'please'], 0, '어휘', 'be pleased to ~(~하게 되어 기쁘다)의 형태입니다.'],
  ['Please ______ a seat at the front of the auditorium.', ['take', 'make', 'do', 'get'], 0, '어휘', 'take a seat(자리에 앉다)은 고정된 표현입니다.'],
  ['The team ______ a good job on the new campaign.', ['did', 'made', 'took', 'went'], 0, '어휘', 'do a good job(잘 해내다)은 고정 표현입니다.'],
  ['We need to ______ a decision by the end of the week.', ['make', 'do', 'take', 'give'], 0, '어휘', 'make a decision(결정을 내리다)은 고정 표현입니다.'],

  // 품사(어형) 변화
  ['The new policy will take ______ on July 1.', ['effect', 'effective', 'effectively', 'effects'], 0, '어형', 'take effect(효력이 발생하다)는 고정 표현이며 effect는 명사입니다.'],
  ['The ______ of the building will begin next month.', ['renovate', 'renovation', 'renovated', 'renovating'], 1, '어형', '문장의 주어 자리는 명사이므로 renovation(보수 공사)이 맞습니다.'],
  ['The applicant has ______ experience in finance.', ['extensive', 'extensively', 'extend', 'extent'], 0, '어형', 'experience를 꾸미는 형용사 extensive(폭넓은)가 맞습니다.'],
  ['Please ______ the attached document before the meeting.', ['review', 'reviews', 'reviewing', 'reviewer'], 0, '어형', '명령문 Please 뒤에는 동사원형 review가 옵니다.'],
  ['The company is ______ for its excellent customer service.', ['known', 'knowledge', 'knew', 'knowing'], 0, '어형', 'be known for ~(~로 알려져 있다)는 수동 표현입니다.'],
  ['The ______ of the report was delayed by a week.', ['publish', 'publication', 'publicly', 'published'], 1, '어형', 'The 뒤에 와서 주어가 되는 명사 publication(발간)이 맞습니다.'],
  ['Her ______ to detail impressed the interviewers.', ['attention', 'attend', 'attentive', 'attentively'], 0, '어형', 'attention to detail(세부 사항에 대한 주의)은 고정 표현이며 명사가 필요합니다.'],
  ['The store will ______ its hours during the holiday season.', ['extend', 'extension', 'extent', 'extensive'], 0, '어형', '동사 자리이고 목적어 its hours를 받는 extend(연장하다)가 맞습니다.'],
  ['The new product was ______ designed for busy professionals.', ['specifically', 'specific', 'specify', 'specifics'], 0, '어형', 'designed를 꾸미는 부사 specifically가 맞습니다.'],
  ['Staff members are ______ to attend the safety workshop.', ['required', 'require', 'requirement', 'requiring'], 0, '어형', 'be required to ~(~해야 한다)는 수동 표현입니다.'],
  ['We offer ______ prices on all items this week.', ['competitive', 'compete', 'competitor', 'competition'], 0, '어형', 'prices를 꾸미는 형용사 competitive(경쟁력 있는)가 맞습니다.'],
  ['The ______ between the two departments improved after the meeting.', ['cooperation', 'cooperate', 'cooperative', 'cooperatively'], 0, '어형', '주어 자리의 명사 cooperation(협력)이 맞습니다.'],
  ['Please ______ your password regularly to keep your account safe.', ['change', 'changed', 'changing', 'chance'], 0, '어형', '명령문 Please 뒤에는 동사원형 change가 옵니다.'],

  // 수량 / 한정사
  ['______ employees attended the training session.', ['Many', 'Much', 'Few', 'Little'], 0, '수량', 'employees는 셀 수 있는 복수 명사이고 긍정 의미이므로 Many가 맞습니다.'],
  ['There is ______ coffee left, so please make another pot.', ['little', 'few', 'a few', 'many'], 0, '수량', 'coffee는 셀 수 없는 명사이므로 little이 맞습니다.'],
  ['Each ______ must bring a valid ID.', ['visitor', 'visitors', 'visiting', 'visited'], 0, '수량', 'Each 뒤에는 단수 명사가 옵니다.'],
  ['Every ______ of the team was invited to the party.', ['member', 'members', 'membership', 'memberships'], 0, '수량', 'Every 뒤에는 단수 명사가 옵니다. 문맥상 "팀원"을 뜻하는 member가 맞습니다.'],
  ['The new product ______ its design award last year.', ['won', 'winned', 'wins', 'winning'], 0, '시제', 'won은 win의 불규칙 과거형으로 last year와 함께 씁니다.'],
  ['The board ______ the proposal at yesterday\'s meeting.', ['approved', 'approve', 'approving', 'approves'], 0, '시제', 'yesterday\'s meeting이라는 과거 시점이므로 과거형 approved가 맞습니다.'],
];

export const QUESTIONS = RAW.map(([q, c, a, type, ex], i) => ({
  id: `q${String(i + 1).padStart(3, '0')}`,
  q,
  c,
  a,
  type,
  ex,
}));
