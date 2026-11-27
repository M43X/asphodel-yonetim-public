/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';

const httpJson = async (url: string) => {
  const res = await (globalThis as any).fetch(url, { headers: { 'User-Agent': 'ASPHODEL-Bot/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const askOlcer = {
  name: 'aşk-ölçer',
  description: 'İki kullanıcı arasındaki aşk oranını hesaplar',
  usage: '.aşk-ölçer [@kişi1] [@kişi2]',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const users = [...message.mentions.users.values()];
    const first = users[0] || message.author;
    const second = users[1] || message.guild?.members.cache.random()?.user || message.client.user;
    if (!second) return message.reply('İkinci kullanıcıyı belirtmelisin.');

    const score = (first.id === second.id) ? 100 : Math.floor(Math.random() * 101);
    const barLen = Math.round(score / 10);
    const bar = '❤️'.repeat(barLen) + '🖤'.repeat(10 - barLen);
    const comment = score >= 90 ? 'Kusursuz bir eşleşme! 💞' : score >= 70 ? 'Çok güzel bir uyum! 💕' :
      score >= 50 ? 'Fena değil, denemeye değer. 💘' : score >= 30 ? 'Biraz daha çaba gerek. 💔' : 'Peşini bırakma! 😢';

    const embed = new EmbedBuilder()
      .setTitle('💘 Aşk Ölçer')
      .setDescription(`${first} 💗 ${second}\n\n${bar} **%${score}**\n\n${comment}`)
      .setColor(0xE91E63);
    await message.reply({ embeds: [embed] });
  }
};

export const randomAnime = {
  name: 'random-anime',
  description: 'Rastgele bir anime önerir',
  usage: '.random-anime',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    try {
      const data = await httpJson('https://api.jikan.moe/v4/random/anime');
      const anime = data?.data;
      if (!anime) return message.reply('Anime bulunamadı.');
      const embed = new EmbedBuilder()
        .setTitle(`🎌 ${anime.title || anime.title_english || 'Anime'}`)
        .setDescription((anime.synopsis || 'Açıklama yok.').replace(/\[Written by MAL Rewrite\]/g, '').slice(0, 1000) + '…')
        .setImage(anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url || null)
        .addFields(
          { name: 'Puan', value: anime.score ? String(anime.score) : '-', inline: true },
          { name: 'Bölüm', value: anime.episodes ? String(anime.episodes) : '-', inline: true },
          { name: 'Tür', value: (anime.genres || []).map((g: any) => g.name).join(', ') || '-', inline: false }
        )
        .setURL(anime.url || null)
        .setColor(0x9B59B6);
      await message.reply({ embeds: [embed] });
    } catch (e) {
      await message.reply('Anime API şu anda erişilemiyor, birazdan tekrar dene.');
    }
  }
};

export const randomManga = {
  name: 'random-manga',
  description: 'Rastgele bir manga önerir',
  usage: '.random-manga',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    try {
      const data = await httpJson('https://api.jikan.moe/v4/random/manga');
      const manga = data?.data;
      if (!manga) return message.reply('Manga bulunamadı.');
      const embed = new EmbedBuilder()
        .setTitle(`📖 ${manga.title || manga.title_english || 'Manga'}`)
        .setDescription((manga.synopsis || 'Açıklama yok.').replace(/\[Written by MAL Rewrite\]/g, '').slice(0, 1000) + '…')
        .setImage(manga.images?.jpg?.large_image_url || manga.images?.jpg?.image_url || null)
        .addFields(
          { name: 'Puan', value: manga.score ? String(manga.score) : '-', inline: true },
          { name: 'Bölüm', value: manga.chapters ? String(manga.chapters) : '-', inline: true }
        )
        .setURL(manga.url || null)
        .setColor(0x9B59B6);
      await message.reply({ embeds: [embed] });
    } catch {
      await message.reply('Manga API şu anda erişilemiyor.');
    }
  }
};

export const havaDurumu = {
  name: 'hava-durumu',
  description: 'Şehrin hava durumunu gösterir',
  usage: '.hava-durumu <şehir>',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const city = args.join(' ').trim();
    if (!city) return message.reply('Bir şehir belirtmelisin.');
    try {
      const data = await httpJson(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
      const current = data?.current_condition?.[0];
      const area = data?.nearest_area?.[0];
      if (!current) return message.reply('Hava durumu verisi bulunamadı.');
      const desc = current.weatherDesc?.[0]?.value || '-';
      const embed = new EmbedBuilder()
        .setTitle(`🌤️ ${area?.areaName?.[0]?.value || city} Hava Durumu`)
        .addFields(
          { name: 'Durum', value: desc, inline: true },
          { name: 'Sıcaklık', value: `${current.temp_C}°C`, inline: true },
          { name: 'Hissedilen', value: `${current.FeelsLikeC}°C`, inline: true },
          { name: 'Nem', value: `%${current.humidity}`, inline: true },
          { name: 'Rüzgar', value: `${current.windspeedKmph} km/sa`, inline: true }
        )
        .setColor(0x3498DB)
        .setFooter({ text: 'Kaynak: wttr.in' });
      await message.reply({ embeds: [embed] });
    } catch {
      await message.reply('Hava durumu servisine ulaşılamadı.');
    }
  }
};

export const dogrulukCesaret = {
  name: 'doğruluk-cesaret',
  description: 'Rastgele doğruluk veya cesaret görevi verir',
  usage: '.doğruluk-cesaret [doğruluk|cesaret]',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const truth = [
      'Son yalanın neydi?', 'En utanç verici anın neydi?', 'Bugün kimseye söylemediğin bir şey?',
      'En sevdiğin şarkıyı söyler misin?', 'Son ağladığın zaman neden ağladın?'
    ];
    const dare = [
      'Sunucudaki birine iltifat et.', 'Kendini komik bir isimle çağır (5 dakika).',
      'Son mesajını tersinden yaz.', 'Bir emoji ile tüm hikayeni anlat.', '10 saniye gözünü kırpma.'
    ];
    const pick = (args[0] || '').toLocaleLowerCase('tr');
    const isTruth = pick.startsWith('d') && !pick.startsWith('ce');
    const isDare = pick.startsWith('ce');
    const type = isTruth ? 'Doğruluk' : isDare ? 'Cesaret' : (Math.random() < 0.5 ? 'Doğruluk' : 'Cesaret');
    const pool = type === 'Doğruluk' ? truth : dare;
    const task = pool[Math.floor(Math.random() * pool.length)];

    const embed = new EmbedBuilder()
      .setTitle(type === 'Doğruluk' ? '✅ Doğruluk' : '🔥 Cesaret')
      .setDescription(`**${task}**\n\n${message.author}, sıra sende!`)
      .setColor(type === 'Doğruluk' ? 0x3498DB : 0xE74C3C);
    await message.reply({ embeds: [embed] });
  }
};

export const say = {
  name: 'say',
  description: 'Sunucu üye sayısını gösterir',
  usage: '.say',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const embed = new EmbedBuilder()
      .setTitle('👥 Sunucu Üyeleri')
      .setDescription(`**${message.guild?.memberCount || 0}** üye bulunuyor.`)
      .setColor(0x2ECC71);
    await message.reply({ embeds: [embed] });
  }
};

export const davet = {
  name: 'davet',
  description: 'Bot davet bağlantısını gösterir',
  usage: '.davet',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const clientId = process.env.DISCORD_CLIENT_ID || message.client.user?.id;
    // Micup davet bağlantısı (discord.com üretimi kütüphane bağlantısı çalışmaz).
    const url = `https://micup.gg/oauth2/authorize?client_id=${clientId}&scope=bot&permissions=3169280`;
    const embed = new EmbedBuilder()
      .setTitle('🤖 ASPHODEL Davet Linki')
      .setDescription(`[Botu sunucuna ekle](${url})`)
      .setColor(0x5865F2);
    await message.reply({ embeds: [embed] });
  }
};
