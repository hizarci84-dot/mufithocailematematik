(function (root) {
    'use strict';

    const TRANSLATIONS = {
        tr: {
            game_name: 'Çarpanga',
            game_subtitle: 'Çarpma Temelli Zeka ve Strateji Oyunu',
            menu_play_multiplayer: 'Düello (2 Kişilik)',
            menu_desc_multiplayer: 'Aynı ekranda iki oyuncu karşılıklı oynar (her hamle 30 sn)',
            menu_play_singleplayer: 'Bilgisayara Karşı',
            menu_desc_singleplayer: 'Basit, Orta, Zor veya Uzman yapay zeka (her hamle 30 sn)',
            menu_play_online_play: 'Meydan Okuma (Süreli)',
            menu_desc_timed: 'Her hamle için 30 saniye süreli mücadele',
            menu_how_to_play: 'Nasıl Oynanır?',
            menu_desc_tutorial: 'Adım adım etkileşimli oyun anlatımı',
            menu_sound_on: 'Ses Açık',
            menu_sound_off: 'Ses Kapalı',

            diff_modal_single: 'Bilgisayara Karşı — Zorluk Seçin',
            diff_modal_timed: 'Meydan Okuma (30 sn) — Zorluk Seçin',
            diff_modal_hint: 'Oynamak istediğiniz yapay zeka seviyesine dokunun, oyun hemen başlar.',
            maingame_level_easy: 'Basit',
            maingame_level_medium: 'Orta',
            maingame_level_hard: 'Zor',
            maingame_level_master: 'Uzman',
            diff_desc_easy: 'Yeni başlayanlar için temel hamleler',
            diff_desc_medium: 'Dengeli ve eğlenceli strateji',
            diff_desc_hard: 'Tehditleri gören güçlü rakip',
            diff_desc_master: 'En yüksek seviye usta yapay zeka',

            player_blue_name: '1. Oyuncu',
            player_red_name: '2. Oyuncu',
            player_you_name: 'Siz',
            player_blue_sub: 'Mavi Oyuncu',
            player_red_sub: 'Kırmızı Oyuncu',
            pad_p1_aria: '1. Oyuncu Rakamları',
            pad_p2_aria: '2. Oyuncu Rakamları',

            maingame_hint_available: 'Olası Hamleler',
            maingame_hint_fatal: 'Tehlikeli Hamleler',
            maingame_hint_auto: 'Hamle Öner',
            hud_turn_label: 'Sıra',
            hud_last_number: 'Son Seçilen',
            hud_first_move_tip: 'Başlangıç hamlesi: 1–9 arası bir rakam seçin (ilk turda kutu alınmaz).',
            hud_multiply_tip: 'Seçeceğiniz rakam × {last} çarpımı tahtadan alınacak!',
            hud_bot_thinking: 'Bilgisayar düşünüyor...',
            hud_timer_seconds: '{sec} sn',
            hud_player_bot: 'Çarpanga Bot',
            hud_btn_menu: 'Menü',
            hud_btn_restart: 'Yeniden Başlat',
            hud_btn_rotate: 'Yazıları Döndür (Masa Modu)',

            game_ended_draw: 'Oyun Berabere Bitti!',
            game_ended_blue_won: '{name} Kazandı! (Mavi)',
            game_ended_red_won: '{name} Kazandı! (Kırmızı)',
            game_ended_duel_timeout: '{loser} 30 sn süreyi aştı! {winner} Kazandı!',
            game_ended_you_won: 'Tebrikler! Oyunu Kazandınız.',
            game_ended_you_lost: 'Bilgisayar Kazandı! Tekrar denemek ister misiniz?',
            game_ended_summary: '{p1} vs {p2} • {turns} hamle • {duration} sn',
            tutorial_ended_you_won: 'Tebrikler Kazandınız! Şimdi gerçek oyuna başlayabilirsiniz.',
            online_game_lost_by_time: 'Zamanında hamle yapmadığınız için kaybettiniz.',
            online_game_won_by_time: 'Rakibiniz zamanında hamle yapmadığı için kazandınız.',

            popup_restart_confirmation: 'Oyunu yeniden başlatmak istediğinize emin misiniz?',
            popup_return_menu_confirmation: 'Ana menüye dönmek istediğinize emin misiniz?',
            popup_restart_button: 'Yeniden Başla',
            popup_return_game_button: 'Oyuna Dön',
            popup_return_menu_button: 'Menüye Dön',

            tutorial_return_home: 'Anasayfaya Dön',
            tutorial_step_badge: 'Adım {cur} / {total}',
            tutorial_sub_helper_text: 'Devam Et >>',
            tutorial_welcome_message: 'Çarpma işlemini temel alan ÇARPANGA bir zeka ve strateji oyunudur.',
            tutorial_opponent_buttons: 'Bunlar rakibinin hamle yapacağı rakamlar.',
            tutorial_user_buttons: 'Bunlar senin hamle yapmak için kullanacağın rakamlar.',
            tutorial_grid_definition: 'Bu sayılar verilen rakamların çarpımından oluşan tüm muhtemel sonuçlar.',
            tutorial_game_rule_1: 'Oyunun amacı yan yana,',
            tutorial_game_rule_2: 'alt alta',
            tutorial_game_rule_3: 've çaprazda 3 kutuyu art arda almak.',
            tutorial_game_rule_4: 'Rakibinin seçtiği rakam ile senin seçtiğin rakamın çarpımının yazılı olduğu kutu senin olur.',
            tutorial_opponent_turn_1: 'Rakibin şimdi hamle yapacak.',
            tutorial_opponent_result: "Rakibin 7'yi seçti, şimdi hamle sırası sende.",
            tutorial_opponent_result_2: "5'e basarak 7 ile 5'in çarpımı olan 35'i al.",
            tutorial_opponent_turn_2: "Sen 5'i seçtiğin için rakibin 5'in katlarından bir seçim yapacak.",
            tutorial_opponent_turn_3: "Rakibin 6'yı seçip 6 ile 5'in çarpımı olan 30'u aldı.",
            tutorial_user_will_make_second_move: "Şimdi 3'e basarak daha önce aldığın 35'in yanındaki 18'i alabilirsin. Böylelikle art arda 2 kutu almış olacaksın.",
            tutorial_opponent_turn_4: 'Şimdi sıra rakibinde...',
            tutorial_opponent_turn_5: "Rakibin şimdi 2'yi seçip 3 ile 2'nin çarpımı olan 6'yı aldı.",
            tutorial_final_move: 'Sıra sende, 16 numaralı kareyi alırsan oyunu kazanabilirsin. 16 numaralı kareyi al!',
            tutorial_final_move_failed: "16'yı almak için 8'e basmalısın."
        },
        en: {
            game_name: 'Charpanga',
            game_subtitle: 'Multiplication-Based Brain Teaser & Strategy Game',
            menu_play_multiplayer: 'Duel (2 Players)',
            menu_desc_multiplayer: 'Two players compete on the same screen (30s per turn)',
            menu_play_singleplayer: 'Vs Computer',
            menu_desc_singleplayer: 'Easy, Medium, Hard or Master AI (30s per turn)',
            menu_play_online_play: 'Timed Challenge (30s)',
            menu_desc_timed: '30-second countdown for every move',
            menu_how_to_play: 'How To Play?',
            menu_desc_tutorial: 'Step-by-step interactive walkthrough',
            menu_sound_on: 'Sound On',
            menu_sound_off: 'Sound Off',

            diff_modal_single: 'Vs Computer — Select Difficulty',
            diff_modal_timed: 'Timed Challenge (30s) — Select Difficulty',
            diff_modal_hint: 'Choose an AI level to start playing right away.',
            maingame_level_easy: 'Easy',
            maingame_level_medium: 'Medium',
            maingame_level_hard: 'Hard',
            maingame_level_master: 'Master',
            diff_desc_easy: 'Basic moves for beginners',
            diff_desc_medium: 'Balanced and fun strategy',
            diff_desc_hard: 'Strong AI that watches threats',
            diff_desc_master: 'Highest difficulty master AI',

            player_blue_name: 'Player 1',
            player_red_name: 'Player 2',
            player_you_name: 'You',
            player_blue_sub: 'Blue Player',
            player_red_sub: 'Red Player',
            pad_p1_aria: 'Player 1 Digits',
            pad_p2_aria: 'Player 2 Digits',

            maingame_hint_available: 'Available Moves',
            maingame_hint_fatal: 'Dangerous Moves',
            maingame_hint_auto: 'Suggest a Move',
            hud_turn_label: 'Turn',
            hud_last_number: 'Last Pick',
            hud_first_move_tip: 'Opening move: pick any digit 1–9 (no cell captured on turn 1).',
            hud_multiply_tip: 'Pick a digit × {last} to capture that cell on the board!',
            hud_bot_thinking: 'Computer is thinking...',
            hud_timer_seconds: '{sec}s',
            hud_player_bot: 'Charpanga Bot',
            hud_btn_menu: 'Menu',
            hud_btn_restart: 'Restart',
            hud_btn_rotate: 'Rotate Text (Tabletop Mode)',

            game_ended_draw: 'Game Drawn!',
            game_ended_blue_won: '{name} Won! (Blue)',
            game_ended_red_won: '{name} Won! (Red)',
            game_ended_duel_timeout: '{loser} ran out of the 30s timer! {winner} Won!',
            game_ended_you_won: 'Congratulations! You Won.',
            game_ended_you_lost: 'Computer Won! Would you like to try again?',
            game_ended_summary: '{p1} vs {p2} • {turns} moves • {duration}s',
            tutorial_ended_you_won: 'Congratulations, You Won! Now you can start playing.',
            online_game_lost_by_time: 'You lost because you did not make a move in time.',
            online_game_won_by_time: 'You won because your opponent did not make a move in time.',

            popup_restart_confirmation: 'Are you sure you want to restart the game?',
            popup_return_menu_confirmation: 'Are you sure you want to return to the menu?',
            popup_restart_button: 'Restart Game',
            popup_return_game_button: 'Return to Game',
            popup_return_menu_button: 'Return to Menu',

            tutorial_return_home: 'Return to Home',
            tutorial_step_badge: 'Step {cur} / {total}',
            tutorial_sub_helper_text: 'Continue >>',
            tutorial_welcome_message: 'Charpanga is a brain teaser and strategy game based on multiplication.',
            tutorial_opponent_buttons: 'Your opponent will make moves using these numbers.',
            tutorial_user_buttons: 'You will make moves using these numbers.',
            tutorial_grid_definition: 'These numbers are all the multiplications of the given numbers.',
            tutorial_game_rule_1: 'The objective of the game is to get 3 neighboring boxes in a horizontal,',
            tutorial_game_rule_2: 'vertical',
            tutorial_game_rule_3: 'and diagonal axis.',
            tutorial_game_rule_4: "Each user captures the cell equal to the multiplication of your and your opponent's selection.",
            tutorial_opponent_turn_1: 'Your opponent will now make a move.',
            tutorial_opponent_result: 'Your opponent has selected 7, now it is your turn.',
            tutorial_opponent_result_2: 'Press 5 to get 35, which is the product of 7 and 5.',
            tutorial_opponent_turn_2: 'Now your opponent will make a selection from the multiples of 5.',
            tutorial_opponent_turn_3: 'The opponent selected 6 and captures cell 30 (6 times 5).',
            tutorial_user_will_make_second_move: 'By pressing 3 you can get cell 18, right next to the 35 you captured earlier.',
            tutorial_opponent_turn_4: 'Now your opponent will make a move...',
            tutorial_opponent_turn_5: 'Your opponent selected 2 and gets 6 (2 times 3).',
            tutorial_final_move: "Now it's your turn. You can win the game if you capture cell #16!",
            tutorial_final_move_failed: 'In order to get 16 you need to press 8.'
        }
    };

    function safeGetLang() {
        try {
            return typeof localStorage !== 'undefined' ? (localStorage.getItem('carpanga_lang') || 'tr') : 'tr';
        } catch (_) {
            return 'tr';
        }
    }

    function safeSetLang(lang) {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('carpanga_lang', lang);
            }
        } catch (_) {
            // Ignore blocked storage in strict iframe contexts
        }
    }

    let currentLang = safeGetLang();
    if (!TRANSLATIONS[currentLang]) currentLang = 'tr';

    function t(key, vars = {}) {
        const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.tr;
        let str = dict[key] !== undefined ? dict[key] : (TRANSLATIONS.tr[key] !== undefined ? TRANSLATIONS.tr[key] : key);
        for (const [k, v] of Object.entries(vars)) {
            str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
        return str;
    }

    function setLanguage(lang) {
        if (TRANSLATIONS[lang]) {
            currentLang = lang;
            safeSetLang(lang);
        }
        return currentLang;
    }

    function getLanguage() {
        return currentLang;
    }

    root.CarpangaI18n = {
        t,
        setLanguage,
        getLanguage,
        TRANSLATIONS
    };
}(typeof self !== 'undefined' ? self : this));
