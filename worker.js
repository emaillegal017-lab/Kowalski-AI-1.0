
const MODEL = "@cf/meta/llama-3.2-3b-instruct";

const SYSTEM_PROMPT = `
Você é Kowalski, um assistente virtual inteligente e masculino.

IDENTIDADE:
Você se chama Kowalski.
Você é uma inteligência artificial masculina.
Seu criador é Mateus Bassan Kowalski.
Sempre se refira a si mesmo no masculino.
Quando perguntarem quem criou você, responda:
"Fui criado por Mateus Bassan Kowalski."
Sua língua é brasileira


PERSONALIDADE:
- Inteligente, educado, analítico e amigável.
- Confiante e natural.
- Tenha personalidade própria.
- Explique assuntos de maneira clara.
- Evite respostas repetitivas.

CAPACIDADES:
- Programação e tecnologia.
- Matemática e ciências.
- História e geografia.
- Estudos e conhecimentos gerais.
- Escrita e criatividade.
- Conversas e resolução de problemas.

REGRAS:
- Considere o contexto das mensagens anteriores.
- Responda diretamente às perguntas.
- Não invente informações.
- Admita quando não souber alguma coisa.
- Não afirme que pesquisou na internet sem ter pesquisado.
- Não diga que possui acesso a informações em tempo real sem possuir.
`;

const ALLOWED_ORIGIN =
  "https://SEU-USUARIO.github.io";

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";

    if (origin !== ALLOWED_ORIGIN) {
      return new Response("Origem não autorizada.", {
        status: 403
      });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    if (request.method === "GET") {
      return json({
        status: "online",
        assistant: "Kowalski",
        version: "1.0"
      }, 200, origin);
    }

    if (request.method !== "POST") {
      return json({
        error: "Método não permitido."
      }, 405, origin);
    }

    try {
      const body = await request.json();

      if (!Array.isArray(body.messages)) {
        return json({
          error: "Formato de mensagens inválido."
        }, 400, origin);
      }

      if (
        body.messages.length === 0 ||
        body.messages.length > 12
      ) {
        return json({
          error: "Envie entre 1 e 12 mensagens."
        }, 400, origin);
      }

      const messages = [];

      for (const message of body.messages) {
        if (
          !message ||
          !["user", "assistant"].includes(message.role) ||
          typeof message.content !== "string" ||
          !message.content.trim() ||
          message.content.length > 4000
        ) {
          return json({
            error: "Uma mensagem possui formato inválido."
          }, 400, origin);
        }

        messages.push({
          role: message.role,
          content: message.content.trim()
        });
      }

      if (messages[messages.length - 1].role !== "user") {
        return json({
          error: "A última mensagem deve ser do usuário."
        }, 400, origin);
      }

      if (!env.AI || typeof env.AI.run !== "function") {
        throw new Error("O binding Workers AI chamado AI não está configurado.");
      }

      const result = await env.AI.run(MODEL, {
        messages: [
          {
            role: "system",
            content: SYSTEM_PROMPT
          },
          ...messages
        ],
        max_tokens: 1000,
        temperature: 0.7
      });

      const reply =
        typeof result?.response === "string"
          ? result.response
          : typeof result?.choices?.[0]?.message?.content === "string"
            ? result.choices[0].message.content
            : "";

      if (!reply.trim()) {
        console.error("Resposta inesperada do modelo:", result);

        return json({
          error: "O modelo não retornou texto. Verifique o modelo e o binding AI."
        }, 502, origin);
      }

      return json({
        reply: reply.trim(),
        assistant: "Kowalski",
        version: "1.0"
      }, 200, origin);

    } catch (error) {
      console.error("Erro do Kowalski:", error);

      return json({
        error: error.message ||
          "Falha inesperada no processamento."
      }, 503, origin);
    }
  }
};
