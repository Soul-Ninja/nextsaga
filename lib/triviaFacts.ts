import type { TriviaItem } from './discovery';

/**
 * Hand-written trivia about stories, arcs and how a series came to be, which no credits database holds. Every answer
 * was checked against the linked page (2026-12-12) before it was added; add nothing from memory alone. Anything that
 * gives away the plot is marked `spoiler`.
 */
const wiki = (page: string) => `https://en.wikipedia.org/wiki/${page}`;

export const FACTS: Record<string, TriviaItem[]> = {
  'tmdb-tv-73223': [ // Black Clover
    { level: 'Fan', q: 'What is hidden inside Asta’s five-leaf grimoire?', a: 'Swords that once belonged to an elf, and a bodiless devil.', spoiler: true, source: wiki('Black_Clover') },
    { level: 'Fan', q: 'Why did the Black Clover manga leave Weekly Shonen Jump?', a: 'It did not end: its weekly run stopped in August 2023, and the story carried on in Jump Giga from December that year.', source: wiki('Black_Clover') },
    { level: 'Deep cut', q: 'Which series did Yuki Tabata make before Black Clover?', a: 'Hungry Joker, a science-fiction story that ran in Weekly Shonen Jump for just 24 chapters between 2012 and 2013.', source: wiki('Black_Clover') },
  ],
  'tmdb-tv-209867': [ // Frieren
    { level: 'Fan', q: 'How did the Frieren anime make its TV debut?', a: 'With a two-hour special on Nippon TV’s Friday film slot, on September 29, 2023.', source: wiki('Frieren') },
    { level: 'Casual', q: 'Does one person write and draw the Frieren manga?', a: 'No. Kanehito Yamada writes it and Tsukasa Abe draws it.', source: wiki('Frieren') },
  ],
  'tmdb-tv-85937': [ // Demon Slayer
    { level: 'Casual', q: 'Can you skip the Mugen Train film and go straight from season 1 to the next arc?', a: 'Better not to. The film adapts the Mugen Train arc and picks up directly after season 1.', source: wiki('Demon_Slayer:_Kimetsu_no_Yaiba_%E2%80%93_The_Movie:_Mugen_Train') },
    { level: 'Fan', q: 'Whose box-office record in Japan did Mugen Train break?', a: 'Spirited Away’s, as the highest-grossing Japanese film there.', source: wiki('Demon_Slayer:_Kimetsu_no_Yaiba_%E2%80%93_The_Movie:_Mugen_Train') },
  ],
  'tmdb-tv-220542': [ // The Apothecary Diaries
    { level: 'Fan', q: 'Where was The Apothecary Diaries first published?', a: 'Online. It started in 2011 as a web novel on Shosetsuka ni Naro, a site where anyone can post fiction.', source: wiki('The_Apothecary_Diaries') },
    { level: 'Deep cut', q: 'Why are there two different Apothecary Diaries manga?', a: 'Two publishers each began an adaptation in 2017: Square Enix with art by Nekokurage, and Shogakukan with art by Minoji Kurata.', source: wiki('The_Apothecary_Diaries') },
  ],
  'tmdb-tv-82684': [ // That Time I Got Reincarnated as a Slime
    { level: 'Casual', q: 'Who gives Rimuru his name?', a: 'Veldora, the Storm Dragon.', source: wiki('That_Time_I_Got_Reincarnated_as_a_Slime') },
    { level: 'Deep cut', q: 'Was the Slime story finished before the anime existed?', a: 'The original web novel was: it ran on Shosetsuka ni Naro from 2013 to 2016, with a printed version starting in 2014.', source: wiki('That_Time_I_Got_Reincarnated_as_a_Slime') },
  ],
  'tmdb-tv-95479': [ // Jujutsu Kaisen
    { level: 'Deep cut', q: 'What was Jujutsu Kaisen 0 called when it first came out?', a: 'Tokyo Metropolitan Curse Technical School. It ran for four chapters in Jump Giga in 2017 and was renamed once the main series existed.', source: wiki('Jujutsu_Kaisen') },
  ],
  'tmdb-tv-37854': [ // One Piece
    { level: 'Casual', q: 'How long did Eiichiro Oda first expect One Piece to run?', a: 'About five years. He had the ending planned, then enjoyed the story too much to finish it that soon.', source: wiki('One_Piece') },
    { level: 'Deep cut', q: 'What came before One Piece chapter 1?', a: 'Two one-shots from 1996, both titled Romance Dawn.', source: wiki('One_Piece') },
  ],
  'tmdb-tv-65930': [ // My Hero Academia
    { level: 'Deep cut', q: 'Which one-shot did My Hero Academia grow out of?', a: '“My Hero”, which Kohei Horikoshi had published in Akamaru Jump.', source: wiki('My_Hero_Academia') },
  ],
};
