export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message, level, function: func } = req.body;
  const GEMINI_API_KEY = process.env.GOOGLE_API_KEY;

  if (!GEMINI_API_KEY) {
    return res.status(500).json({ error: 'API 키가 설정되지 않았습니다.' });
  }

  try {
    // 💡 신규 계정에 맞춰 gemini-3.5-flash 모델을 정확하게 호출합니다.
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `너는 코딩 동아리 고3 학생들을 위한 파이썬 튜터야. 학생 수준은 ${level}이야.\n기능: ${func}\n\n질문: ${message}`
          }]
        }]
      })
    });

    const data = await response.json();

    // API 내부 에러가 반환되었는지 체크
    if (data.error) {
      console.error('Gemini API Error:', data.error);
      return res.status(500).json({ reply: `API 오류: ${data.error.message}` });
    }

    // 구조를 안전하게 단계별로 확인하며 추출 (undefined 방지)
    if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0]) {
      const reply = data.candidates[0].content.parts[0].text;
      return res.status(200).json({ reply });
    } else {
      console.error('Unexpected data structure:', data);
      return res.status(500).json({ reply: '응답 데이터 구조가 올바르지 않습니다.' });
    }

  } catch (error) {
    console.error('Server Error:', error);
    return res.status(500).json({ reply: '서버 오류가 발생하여 답변을 생성할 수 없습니다.' });
  }
}