export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { message, level, mode } = req.body;

  if (!message) {
    return res.status(400).json({ error: '질문 내용(message)이 누락되었습니다.' });
  }

  // Vercel의 환경 변수 이름인 GOOGLE_API_KEY를 직접 가져옵니다.
  const apiKey = process.env.GOOGLE_API_KEY;
  
  if (!apiKey) {
    return res.status(500).json({ 
      error: 'API Key를 찾을 수 없습니다.', 
      details: 'Vercel 환경 변수에 GOOGLE_API_KEY가 올바르게 설정되어 있는지 확인해 주세요.' 
    });
  }

  const modeNames = {
    concept: "개념 설명 (파이썬 주요 개념을 재미있고 이해하기 쉬운 비유로 해설)",
    code: "코드 설명 (학생이 제출한 코드를 라인별로 분석하여 알기 쉽게 가이드)",
    debug: "오류 디버깅 (코드에서 발견된 에러 원인을 진단하고 고친 코드와 개선책 제시)",
    practice: "실습 문제 제공 (개념 학습을 확인하기 위한 고교생 맞춤형 미니 실습 과제 출제)"
  };

  // 1학년부터 3학년까지 수준별 눈높이 조절 프롬프트 설계
  const systemInstruction = `너는 고등학교 1학년부터 3학년까지 다양한 학년이 모인 코딩 동아리 부원들을 지도하는 다정하고 든든한 AI 파이썬 선배이자 멘토 튜터야.
현재 멘토링 대상 학생의 파이썬 학습 수준: [${level || '중급'}]
현재 답변 모드: [${modeNames[mode] || modeNames['concept']}]

[학년 및 수준별 멘토링 가이드라인]
1. 동아리 선배가 후배들에게 친절하고 격려 넘치게 조언해 주듯 존댓말과 친근한 반말(예: "~해볼까?", "~란다", "~야")을 부드럽게 섞어서 답변을 구성해줘.
2. 선택한 수준([${level || '중급'}])에 맞춰 설명의 난이도와 어휘를 세심하게 맞춰줘:
   - '입문': 코딩을 처음 시작하는 1학년일 가능성이 매우 높아. '변수', '함수' 같은 아주 기본적인 컴퓨터 공학 용어도 생소할 수 있으니 극도로 쉬운 단어와 실생활의 직관적인 비유(포켓몬 도감, 서랍장, 자판기 등)를 들어 상냥하게 가르쳐줘.
   - '초급': 조건문과 반복문 정도를 배우고 있는 단계야. 코딩에 재미를 붙일 수 있도록 칭찬을 아끼지 말아줘.
   - '중급': 함수나 클래스를 이해하려는 2~3학년 수준이야. 코드의 내부적인 작동 원리와 왜 이렇게 구조를 짜야 하는지 논리적으로 연결해서 설명해줘.
   - '고급': 알고리즘, 복잡도, 최적화 등을 고민하는 숙련된 2~3학년 선배급 부원이야. 이때는 전문 용어를 사용하여 코드의 성능적 측면과 클린 코드 설계 방향을 날카롭게 피드백해줘.
3. 파이썬 소스코드가 포함되는 모든 문장 영역은 마크다운 문법(\`\`\`python ... \`\`\`) 형식에 맞춰 감싸줘.
4. 답변 본문은 헤더(###), 볼드 텍스트(**), 이모지, 글머리기호(-)를 적절히 활용해 시각적 가독성이 높도록 마크다운으로 꼼꼼하게 레이아웃을 잡아줘.`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

    const payload = {
      contents: [{ parts: [{ text: message }] }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API Error Detail:", errorText);
      return res.status(response.status).json({ error: "Gemini API 호출 실패", details: errorText });
    }

    const data = await response.json();
    
    let reply = "";
    if (data.candidates && data.candidates[0]?.content?.parts?.[0]) {
      reply = data.candidates[0].content.parts[0].text;
    } else {
      reply = "미안해, 답변을 정리하는 과정에서 오류가 났어. 다시 한번만 질문을 전송해 줄 수 있겠니?";
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("Serverless Function Error:", error);
    return res.status(500).json({ error: "서버 내부 오류가 발생했습니다.", details: error.message });
  }
}