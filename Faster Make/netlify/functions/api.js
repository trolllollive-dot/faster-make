const { getStore } = require("@netlify/blobs");

const store = getStore({
  name: "faster-make-data",
  consistency: "strong"
});

const defaultData = {
  nextCampaignId: 1,
  nextSkinId: 1,
  campaigns: [],
  skins: []
};

async function readData() {
  const data = await store.get("database", { type: "json" });
  return data || structuredClone(defaultData);
}

async function writeData(data) {
  await store.setJSON("database", data);
}

function json(body, status = 200) {
  return {
    statusCode: status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(body)
  };
}

exports.handler = async (event) => {
  try {
    if (event.httpMethod === "GET") {
      const data = await readData();
      return json({
        campaigns: data.campaigns,
        skins: data.skins
      });
    }

    if (event.httpMethod !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const body = JSON.parse(event.body || "{}");
    const action = body.action;
    const data = await readData();

    if (action === "createCampaign") {
      const name = String(body.name || "").trim();
      if (!name) return json({ error: "Название кампании пустое" }, 400);

      const active = data.campaigns[data.campaigns.length - 1];
      if (active) {
        active.submissionsOpen = false;
        active.votingOpen = false;
      }

      const campaign = {
        id: data.nextCampaignId++,
        name,
        submissionsOpen: true,
        votingOpen: false
      };
      data.campaigns.push(campaign);
      await writeData(data);
      return json({ ok: true, campaign });
    }

    if (action === "renameCampaign") {
      const campaign = data.campaigns.find(c => c.id === Number(body.id));
      if (!campaign) return json({ error: "Кампания не найдена" }, 404);
      campaign.name = String(body.name || "").trim();
      await writeData(data);
      return json({ ok: true });
    }

    if (action === "deleteCampaign") {
      const id = Number(body.id);
      data.campaigns = data.campaigns.filter(c => c.id !== id);
      data.skins = data.skins.filter(s => s.campaignId !== id);
      await writeData(data);
      return json({ ok: true });
    }

    if (action === "toggleSubmissions") {
      const campaign = data.campaigns.find(c => c.id === Number(body.id));
      if (!campaign) return json({ error: "Кампания не найдена" }, 404);
      campaign.submissionsOpen = !campaign.submissionsOpen;
      await writeData(data);
      return json({ ok: true });
    }

    if (action === "toggleVoting") {
      const campaign = data.campaigns.find(c => c.id === Number(body.id));
      if (!campaign) return json({ error: "Кампания не найдена" }, 404);
      campaign.votingOpen = !campaign.votingOpen;
      await writeData(data);
      return json({ ok: true });
    }

    if (action === "createSkin") {
      const campaign = data.campaigns.find(c => c.id === Number(body.campaignId));
      if (!campaign) return json({ error: "Кампания не найдена" }, 404);
      if (!campaign.submissionsOpen) return json({ error: "Приём работ закрыт" }, 403);
      if (!body.img) return json({ error: "Файл изображения не передан" }, 400);

      const skin = {
        id: data.nextSkinId++,
        campaignId: campaign.id,
        title: String(body.title || ""),
        desc: String(body.desc || ""),
        img: String(body.img),
        author: String(body.author || ""),
        likes: 0,
        likedBy: [],
        rank: null
      };

      data.skins.push(skin);
      await writeData(data);
      return json({ ok: true, skin });
    }

    if (action === "updateSkin") {
      const skin = data.skins.find(s => s.id === Number(body.id));
      if (!skin) return json({ error: "Скин не найден" }, 404);

      skin.title = String(body.title ?? skin.title);
      skin.desc = String(body.desc ?? skin.desc);
      if (body.img) skin.img = String(body.img);

      await writeData(data);
      return json({ ok: true });
    }

    if (action === "deleteSkin") {
      const id = Number(body.id);
      data.skins = data.skins.filter(s => s.id !== id);
      await writeData(data);
      return json({ ok: true });
    }

    if (action === "setRank") {
      const skin = data.skins.find(s => s.id === Number(body.id));
      if (!skin) return json({ error: "Скин не найден" }, 404);
      skin.rank = body.rank === "winner" || body.rank === "runner-up" ? body.rank : null;
      await writeData(data);
      return json({ ok: true });
    }

    if (action === "likeSkin") {
      const skin = data.skins.find(s => s.id === Number(body.id));
      if (!skin) return json({ error: "Скин не найден" }, 404);

      const campaign = data.campaigns.find(c => c.id === skin.campaignId);
      if (!campaign || !campaign.votingOpen) {
        return json({ error: "Голосование закрыто" }, 403);
      }

      const username = String(body.username || "");
      if (!username) return json({ error: "Пользователь не указан" }, 400);

      skin.likedBy = Array.isArray(skin.likedBy) ? skin.likedBy : [];
      const index = skin.likedBy.indexOf(username);

      if (index >= 0) {
        skin.likedBy.splice(index, 1);
        skin.likes = Math.max(0, Number(skin.likes || 0) - 1);
      } else {
        skin.likedBy.push(username);
        skin.likes = Number(skin.likes || 0) + 1;
      }

      await writeData(data);
      return json({ ok: true, likes: skin.likes });
    }

    return json({ error: "Неизвестное действие" }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: error.message || "Внутренняя ошибка Netlify Function" }, 500);
  }
};
