// Русские названия структур атласа. Точные совпадения + правила для типовых названий.
// Если перевода нет — показываем международное название и русское название группы.
const EXACT = {
  // мышцы
  "Abductor pollicis longus": "Длинная мышца, отводящая большой палец кисти", "Acromial part of deltoid muscle": "Акромиальная (средняя) часть дельтовидной мышцы",
  "Adductor brevis": "Короткая приводящая мышца", "Adductor longus": "Длинная приводящая мышца", "Adductor magnus": "Большая приводящая мышца",
  "Anconeus muscle": "Локтевая мышца", "Anterior belly of digastric muscle": "Переднее брюшко двубрюшной мышцы", "Posterior belly of digastric muscle": "Заднее брюшко двубрюшной мышцы",
  "Ascending part of trapezius muscle": "Восходящая (нижняя) часть трапециевидной мышцы", "Transverse part of trapezius muscle": "Поперечная (средняя) часть трапециевидной мышцы", "Descending part of trapezius muscle": "Нисходящая (верхняя) часть трапециевидной мышцы",
  "Brachialis muscle": "Плечевая мышца", "Brachioradialis muscle": "Плечелучевая мышца", "Bucinator": "Щёчная мышца", "Calcaneal tendon": "Пяточное (ахиллово) сухожилие",
  "Clavicular head of pectoralis major muscle": "Ключичная часть большой грудной мышцы", "Sternocostal head of pectoralis major muscle": "Грудино-рёберная часть большой грудной мышцы",
  "Clavicular part of deltoid muscle": "Ключичная (передняя) часть дельтовидной мышцы", "Scapular spinal part of deltoid muscle": "Лопаточная (задняя) часть дельтовидной мышцы",
  "Coracobrachialis muscle": "Клювовидно-плечевая мышца", "Corrugator supercilii": "Мышца, сморщивающая бровь", "Deep head of pronator teres": "Глубокая головка круглого пронатора", "Superficial head of pronator teres": "Поверхностная головка круглого пронатора",
  "Deep part of masseter": "Глубокая часть жевательной мышцы", "Superficial part of masseter": "Поверхностная часть жевательной мышцы", "Depressor anguli oris": "Мышца, опускающая угол рта",
  "Depressor labii inferioris": "Мышца, опускающая нижнюю губу", "Depressor septi nasi": "Мышца, опускающая перегородку носа", "Extensor carpi radialis brevis": "Короткий лучевой разгибатель запястья",
  "Extensor carpi radialis longus": "Длинный лучевой разгибатель запястья", "Extensor digiti minimi": "Разгибатель мизинца", "Extensor digitorum": "Разгибатель пальцев", "Extensor indicis": "Разгибатель указательного пальца",
  "Extensor pollicis brevis": "Короткий разгибатель большого пальца кисти", "Extensor pollicis longus": "Длинный разгибатель большого пальца кисти", "External abdominal oblique muscle": "Наружная косая мышца живота",
  "Internal abdominal oblique muscle": "Внутренняя косая мышца живота", "Flexor carpi radialis": "Лучевой сгибатель запястья", "Flexor digitorum profundus": "Глубокий сгибатель пальцев", "Flexor pollicis longus": "Длинный сгибатель большого пальца кисти",
  "Frontalis muscle": "Лобное брюшко затылочно-лобной мышцы", "Occipitalis muscle": "Затылочное брюшко затылочно-лобной мышцы", "Gluteus maximus muscle": "Большая ягодичная мышца", "Gluteus medius muscle": "Средняя ягодичная мышца",
  "Gluteus minimus muscle": "Малая ягодичная мышца", "Gracilis muscle": "Тонкая мышца", "Humeral head of extensor carpi ulnaris": "Плечевая головка локтевого разгибателя запястья", "Ulnar head of extensor carpi ulnaris": "Локтевая головка локтевого разгибателя запястья",
  "Humeral head of flexor carpi ulnaris": "Плечевая головка локтевого сгибателя запястья", "Ulnar head of flexor carpi ulnaris": "Локтевая головка локтевого сгибателя запястья",
  "Humero-ulnar head of flexor digitorum superficialis": "Плечелоктевая головка поверхностного сгибателя пальцев", "Radial head of flexor digitorum superficialis": "Лучевая головка поверхностного сгибателя пальцев",
  "Iliocostalis colli muscle": "Подвздошно-рёберная мышца шеи", "Iliocostalis lumborum muscle": "Подвздошно-рёберная мышца поясницы", "Iliocostalis thoracis muscle": "Подвздошно-рёберная мышца груди",
  "Inferior head of lateral pterygoid muscle": "Нижняя головка латеральной крыловидной мышцы", "Superior head of lateral pterygoid muscle": "Верхняя головка латеральной крыловидной мышцы", "Medial pterygoid muscle": "Медиальная крыловидная мышца",
  "Lateral head of gastrocnemius": "Латеральная головка икроножной мышцы", "Medial head of gastrocnemius": "Медиальная головка икроножной мышцы", "Lateral head of triceps brachii": "Латеральная головка трицепса",
  "Long head of triceps brachii": "Длинная головка трицепса", "Medial head of triceps brachii": "Медиальная головка трицепса", "Latissimus dorsi muscle": "Широчайшая мышца спины", "Levator anguli oris": "Мышца, поднимающая угол рта",
  "Levator labii superioris": "Мышца, поднимающая верхнюю губу", "Levator nasolabialis": "Мышца, поднимающая верхнюю губу и крыло носа", "Levator scapulae": "Мышца, поднимающая лопатку",
  "Long head of biceps brachii": "Длинная головка бицепса", "Short head of biceps brachii": "Короткая головка бицепса", "Long head of biceps femoris": "Длинная головка двуглавой мышцы бедра", "Short head of biceps femoris": "Короткая головка двуглавой мышцы бедра",
  "Longissimus capitis muscle": "Длиннейшая мышца головы", "Longissimus colli muscle": "Длиннейшая мышца шеи", "Longissimus thoracis muscle": "Длиннейшая мышца груди", "Mentalis muscle": "Подбородочная мышца",
  "Multifidus colli muscle": "Многораздельная мышца шеи", "Multifidus lumborum muscle": "Многораздельная мышца поясницы", "Multifidus thoracis muscle": "Многораздельная мышца груди", "Mylohyoid muscle": "Челюстно-подъязычная мышца",
  "Nasalis muscle": "Носовая мышца", "Omohyoid muscle": "Лопаточно-подъязычная мышца", "Orbicularis oris muscle": "Круговая мышца рта", "Orbital part of orbicularis oculi": "Глазничная часть круговой мышцы глаза",
  "Palpebral part of orbicularis oculi": "Вековая часть круговой мышцы глаза", "Palmaris longus muscle": "Длинная ладонная мышца", "Pectineus muscle": "Гребенчатая мышца", "Plantaris muscle": "Подошвенная мышца", "Platysma": "Подкожная мышца шеи",
  "Procerus muscle": "Мышца гордецов", "Pronator quadratus": "Квадратный пронатор", "Pyramidalis muscle": "Пирамидальная мышца", "Quadratus lumborum muscle": "Квадратная мышца поясницы", "Rectus abdominis muscle": "Прямая мышца живота",
  "Rectus femoris muscle": "Прямая мышца бедра", "Rhomboid major muscle": "Большая ромбовидная мышца", "Rhomboid minor muscle": "Малая ромбовидная мышца", "Risorius muscle": "Мышца смеха",
  "Scalenus anterior muscle": "Передняя лестничная мышца", "Scalenus medius muscle": "Средняя лестничная мышца", "Scalenus posterior muscle": "Задняя лестничная мышца", "Semimembranosus muscle": "Полуперепончатая мышца",
  "Semispinalis colli muscle": "Полуостистая мышца шеи", "Semispinalis thoracis muscle": "Полуостистая мышца груди", "Semitendinosus muscle": "Полусухожильная мышца", "Soleus muscle": "Камбаловидная мышца",
  "Spinalis capitis muscle": "Остистая мышца головы", "Spinalis colli muscle": "Остистая мышца шеи", "Spinalis thoracis muscle": "Остистая мышца груди", "Splenius capitis muscle": "Ременная мышца головы", "Splenius colli muscle": "Ременная мышца шеи",
  "Sternocleidomastoid muscle": "Грудино-ключично-сосцевидная мышца", "Sternohyoid muscle": "Грудино-подъязычная мышца", "Sternothyroid muscle": "Грудино-щитовидная мышца", "Stylohyoid muscle": "Шилоподъязычная мышца", "Thyrohyoid muscle": "Щитоподъязычная мышца",
  "Supinator": "Мышца-супинатор", "Temporalis muscle": "Височная мышца", "Temporoparietalis muscle": "Височно-теменная мышца", "Teres major muscle": "Большая круглая мышца", "Teres minor muscle": "Малая круглая мышца",
  "Vastus intermedius muscle": "Промежуточная широкая мышца бедра", "Vastus lateralis muscle": "Латеральная широкая мышца бедра", "Vastus medialis muscle": "Медиальная широкая мышца бедра",
  "Zygomaticus major muscle": "Большая скуловая мышца", "Zygomaticus minor muscle": "Малая скуловая мышца", "Sartorius muscle": "Портняжная мышца", "Tibialis anterior muscle": "Передняя большеберцовая мышца",
  "Serratus anterior muscle": "Передняя зубчатая мышца", "Infraspinatus muscle": "Подостная мышца", "Supraspinatus muscle": "Надостная мышца", "Subscapularis muscle": "Подлопаточная мышца", "Pectoralis minor muscle": "Малая грудная мышца",
  "Tensor fasciae latae": "Мышца, напрягающая широкую фасцию", "Diaphragm": "Диафрагма", "Transversus abdominis muscle": "Поперечная мышца живота", "Iliacus muscle": "Подвздошная мышца", "Psoas major": "Большая поясничная мышца",
  "Fibularis longus muscle": "Длинная малоберцовая мышца", "Fibularis brevis muscle": "Короткая малоберцовая мышца", "Extensor digitorum longus": "Длинный разгибатель пальцев стопы", "Extensor hallucis longus": "Длинный разгибатель большого пальца стопы",
  "Tibialis posterior muscle": "Задняя большеберцовая мышца", "Flexor digitorum longus": "Длинный сгибатель пальцев стопы", "Flexor hallucis longus": "Длинный сгибатель большого пальца стопы", "Popliteus muscle": "Подколенная мышца",
  "Piriformis muscle": "Грушевидная мышца", "External intercostal muscles": "Наружные межрёберные мышцы", "Internal intercostal muscles": "Внутренние межрёберные мышцы", "Subclavius muscle": "Подключичная мышца",
  // кости
  "Atlas (C1)": "Атлант (I шейный позвонок)", "Axis (C2)": "Осевой позвонок (II шейный)", "Body of sternum": "Тело грудины", "Manubrium of sternum": "Рукоятка грудины", "Xiphoid process": "Мечевидный отросток",
  "Clavicle": "Ключица", "Coccyx": "Копчик", "Sacrum": "Крестец", "Femur": "Бедренная кость", "Fibula": "Малоберцовая кость", "Tibia": "Большеберцовая кость", "Patella": "Надколенник", "Humerus": "Плечевая кость",
  "Radius": "Лучевая кость", "Ulna": "Локтевая кость", "Scapula": "Лопатка", "Hip bone": "Тазовая кость", "Frontal bone": "Лобная кость", "Parietal bone": "Теменная кость", "Occipital bone": "Затылочная кость",
  "Temporal bone": "Височная кость", "Sphenoid bone": "Клиновидная кость", "Ethmoid bone": "Решётчатая кость", "Maxilla": "Верхняя челюсть", "Mandible": "Нижняя челюсть", "Zygomatic bone": "Скуловая кость",
  "Nasal bone": "Носовая кость", "Lacrimal bone": "Слёзная кость", "Palatine bone": "Нёбная кость", "Vomer": "Сошник", "Inferior nasal concha bone": "Нижняя носовая раковина", "Hyoid bone": "Подъязычная кость",
  "Malleus": "Молоточек", "Incus": "Наковальня", "Stapes": "Стремечко", "Thyroid cartilage": "Щитовидный хрящ", "Cricoid cartilage": "Перстневидный хрящ", "Arytenoid cartilage": "Черпаловидный хрящ",
  "Corniculate cartilage": "Рожковидный хрящ", "Nasal septal cartilage": "Хрящ перегородки носа", "Lateral process of nasal septal cartilage": "Боковой отросток хряща перегородки носа", "Major alar cartilage": "Большой хрящ крыла носа",
  "Calcaneus": "Пяточная кость", "Talus": "Таранная кость", "Navicular bone": "Ладьевидная кость стопы", "Cuboid bone": "Кубовидная кость", "Medial cuneiform bone": "Медиальная клиновидная кость",
  "Intermediate cuneiform bone": "Промежуточная клиновидная кость", "Lateral cuneiform bone": "Латеральная клиновидная кость", "Scaphoid bone": "Ладьевидная кость кисти", "Lunate bone": "Полулунная кость",
  "Triquetrum bone": "Трёхгранная кость", "Pisiform bone": "Гороховидная кость", "Trapezium bone": "Кость-трапеция", "Trapezoid bone": "Трапециевидная кость", "Capitate bone": "Головчатая кость", "Hamate bone": "Крючковидная кость",
  "Sesamoid bones of foot": "Сесамовидные кости стопы",
  // органы
  "Liver": "Печень", "Gallbladder": "Желчный пузырь", "Bile duct": "Общий желчный проток", "Stomach": "Желудок", "Oesophagus": "Пищевод", "Duodenum": "Двенадцатиперстная кишка", "Jejunum": "Тощая кишка",
  "Ascending colon": "Восходящая ободочная кишка", "Transverse colon": "Поперечная ободочная кишка", "Descending colon": "Нисходящая ободочная кишка", "Sigmoid colon": "Сигмовидная кишка", "Vermiform appendix": "Червеобразный отросток (аппендикс)",
  "Pancreas": "Поджелудочная железа", "Pancreatic duct": "Проток поджелудочной железы", "Accessory pancreatic duct": "Добавочный проток поджелудочной железы", "Urinary bladder": "Мочевой пузырь", "Ureter": "Мочеточник",
  "Spleen": "Селезёнка", "Uterus": "Матка", "Cervix of uterus": "Шейка матки", "Ovary": "Яичник", "Uterine tube": "Маточная (фаллопиева) труба", "Vagina": "Влагалище", "Mammary gland": "Молочная железа (дольки)", "Lactiferous ducts": "Млечные протоки", "Prostate": "Предстательная железа", "Left seminal vesicle": "Левый семенной пузырёк", "Right seminal vesicle": "Правый семенной пузырёк", "Left testis": "Левое яичко", "Right testis": "Правое яичко", "Left epididymis": "Придаток левого яичка", "Right epididymis": "Придаток правого яичка", "Ductus deferens": "Семявыносящий проток",
  "Right kidney": "Правая почка", "Left kidney": "Левая почка", "Suprarenal gland": "Надпочечник", "Thyroid gland": "Щитовидная железа", "Superior parathyroid gland": "Верхняя паращитовидная железа", "Inferior parathyroid gland": "Нижняя паращитовидная железа",
  "Parotid gland": "Околоушная слюнная железа", "Parotid duct": "Проток околоушной железы", "Submandibular gland": "Поднижнечелюстная железа", "Submandibular duct": "Проток поднижнечелюстной железы", "Sublingual gland": "Подъязычная железа",
  "Adenohypophysis": "Передняя доля гипофиза", "Neurohypophysis": "Задняя доля гипофиза", "Pineal gland": "Шишковидная железа (эпифиз)", "Pineal body": "Шишковидное тело", "Trachea": "Трахея",
  "Superior lobe of right lung": "Верхняя доля правого лёгкого", "Middle lobe of right lung": "Средняя доля правого лёгкого", "Inferior lobe of right lung": "Нижняя доля правого лёгкого",
  "Superior lobe of left lung": "Верхняя доля левого лёгкого", "Inferior lobe of left lung": "Нижняя доля левого лёгкого", "Right main bronchus": "Правый главный бронх", "Left main bronchus": "Левый главный бронх",
  "Tongue": "Язык", "Soft palate": "Мягкое нёбо", "Uvula of palate": "Нёбный язычок", "Epiglottis": "Надгортанник", "Nasopharynx": "Носоглотка", "Oropharynx": "Ротоглотка", "Laryngopharynx": "Гортаноглотка",
  "Cerebellum": "Мозжечок", "Pons": "Мост", "Midbrain": "Средний мозг", "Medulla oblongata": "Продолговатый мозг", "Hypothalamus": "Гипоталамус", "Third ventricle": "Третий желудочек мозга", "Fourth ventricle": "Четвёртый желудочек мозга",
  "Cerebral aqueduct": "Водопровод мозга", "Habenula": "Поводок", "Tuber cinereum": "Серый бугор",
  "Cavity of left atrium": "Полость левого предсердия", "Cavity of right atrium": "Полость правого предсердия", "Cavity of left ventricle": "Полость левого желудочка", "Cavity of right ventricle": "Полость правого желудочка",
  "Wall of left atrium": "Стенка левого предсердия", "Wall of right atrium": "Стенка правого предсердия", "Wall of left ventricle": "Стенка левого желудочка", "Wall of right ventricle": "Стенка правого желудочка",
  "Coronary sinus": "Венечный синус", "Great cardiac vein": "Большая вена сердца", "Small cardiac vein": "Малая вена сердца", "Trunk of left coronary artery": "Ствол левой коронарной артерии", "Trunk of right coronary artery": "Ствол правой коронарной артерии",
  // сосуды
  "Ascending aorta": "Восходящая аорта", "Aortic arch": "Дуга аорты", "Abdominal aorta": "Брюшная аорта", "Thoracic aorta": "Грудная аорта", "Brachiocephalic trunk": "Плечеголовной ствол", "Coeliac trunk": "Чревный ствол",
  "Pulmonary trunk": "Лёгочный ствол", "Bifurcation of pulmonary trunk": "Разветвление лёгочного ствола", "Inferior vena cava (abdominal part)": "Нижняя полая вена (брюшная часть)", "Inferior vena cava (thoracic part)": "Нижняя полая вена (грудная часть)",
  "Superior vena cava": "Верхняя полая вена", "Hepatic portal vein": "Воротная вена печени", "Great saphenous vein": "Большая подкожная вена ноги", "Small saphenous vein": "Малая подкожная вена ноги", "Cephalic vein": "Латеральная подкожная вена руки", "Basilic vein": "Медиальная подкожная вена руки",
  "Azygos vein": "Непарная вена", "Hemi-azygos vein": "Полунепарная вена", "Accessory hemi-azygos vein": "Добавочная полунепарная вена", "Dorsalis pedis artery": "Тыльная артерия стопы",
  // кожа
  "Hairs of head": "Волосы головы", "Hairs of eyebrow": "Волосы бровей", "Eyelashes": "Ресницы", "Nail plate": "Ногтевая пластина (кисть)", "Nail plate (foot)": "Ногтевая пластина (стопа)", "Umbilicus": "Пупок", "Palm": "Ладонь", "Sole": "Подошва", "Eyebrow": "Бровь", "Philtrum": "Губной желобок",
};
const ORD = { First: "первого", Second: "второго", Third: "третьего", Fourth: "четвёртого", Fifth: "пятого", Sixth: "шестого", Seventh: "седьмого", Eighth: "восьмого", Ninth: "девятого", Tenth: "десятого", Eleventh: "одиннадцатого", Twelfth: "двенадцатого" };
const ORDF = { First: "Первое", Second: "Второе", Third: "Третье", Fourth: "Четвёртое", Fifth: "Пятое", Sixth: "Шестое", Seventh: "Седьмое", Eighth: "Восьмое", Ninth: "Девятое", Tenth: "Десятое", Eleventh: "Одиннадцатое", Twelfth: "Двенадцатое" };
const ORDM = { First: "Первая", Second: "Вторая", Third: "Третья", Fourth: "Четвёртая", Fifth: "Пятая" };
const ADJ = { // для сосудов: прилагательное ж.р. (артерия/вена)
  "Femoral": "бедренная", "Deep femoral": "глубокая бедренная", "Popliteal": "подколенная", "Anterior tibial": "передняя большеберцовая", "Posterior tibial": "задняя большеберцовая", "Fibular": "малоберцовая",
  "Common iliac": "общая подвздошная", "External iliac": "наружная подвздошная", "Internal iliac": "внутренняя подвздошная", "Renal": "почечная", "Splenic": "селезёночная", "Common hepatic": "общая печёночная",
  "Superior mesenteric": "верхняя брыжеечная", "Inferior mesenteric": "нижняя брыжеечная", "Gastroduodenal": "желудочно-двенадцатиперстная", "Subclavian": "подключичная", "Axillary": "подмышечная", "Brachial": "плечевая",
  "Deep brachial": "глубокая плечевая", "Radial": "лучевая", "Ulnar": "локтевая", "Common carotid": "общая сонная", "External carotid": "наружная сонная", "Internal carotid": "внутренняя сонная", "Vertebral": "позвоночная",
  "Basilar": "базилярная", "Facial": "лицевая", "Common facial": "общая лицевая", "Lingual": "язычная", "Occipital": "затылочная", "Superficial temporal": "поверхностная височная", "Maxillary": "верхнечелюстная",
  "Internal jugular": "внутренняя яремная", "External jugular": "наружная яремная", "Anterior jugular": "передняя яремная", "Brachiocephalic": "плечеголовная", "Internal thoracic": "внутренняя грудная",
  "Anterior cerebral": "передняя мозговая", "Middle cerebral": "средняя мозговая", "Posterior cerebral": "задняя мозговая", "Inferior epigastric": "нижняя надчревная", "Superior epigastric": "верхняя надчревная",
  "Inferior gluteal": "нижняя ягодичная", "Superior gluteal": "верхняя ягодичная", "Ileocolic": "подвздошно-ободочная", "Iliolumbar": "подвздошно-поясничная", "Angular": "угловая", "Inferior thyroid": "нижняя щитовидная",
  "Superior thyroid": "верхняя щитовидная", "Hepatic": "печёночная", "Gonadal": "гонадная", "Testicular": "яичковая", "Lumbar": "поясничная", "Median cubital": "срединная локтевая", "Inferior phrenic": "нижняя диафрагмальная",
};
const ADJ_PL = { "Hepatic veins": "Печёночные вены", "Brachial veins": "Плечевые вены", "Fibular veins": "Малоберцовые вены", "Anterior tibial veins": "Передние большеберцовые вены", "Posterior tibial veins": "Задние большеберцовые вены", "Genicular veins": "Коленные вены" };
const REG = { Anterior: "Передняя", Posterior: "Задняя", Lateral: "Латеральная", Medial: "Медиальная" };
const REG_OF = { arm: "плеча", forearm: "предплечья", thigh: "бедра", leg: "голени", knee: "колена", elbow: "локтя", wrist: "запястья", ankle: "голеностопа", neck: "шеи", abdomen: "живота", thorax: "груди" };
const SKIN = { "Deltoid region": "Дельтовидная область", "Pectoral region": "Грудная область", "Mammary region": "Молочная область", "Inframammary region": "Подгрудная область", "Epigastric region": "Надчревная область",
  "Umbilical region": "Пупочная область", "Hypogastric region": "Подчревная область", "Hypochondriac region": "Подреберная область", "Inguinal region": "Паховая область", "Lumbar region": "Поясничная область",
  "Sacral region": "Крестцовая область", "Gluteal region": "Ягодичная область", "Gluteal fold": "Ягодичная складка", "Scapular region": "Лопаточная область", "Interscapular region": "Межлопаточная область",
  "Infrascapular region": "Подлопаточная область", "Vertebral region": "Позвоночная область", "Frontal region": "Лобная область", "Parietal region": "Теменная область", "Occipital region": "Затылочная область",
  "Temporal region": "Височная область", "Orbital region": "Глазничная область", "Nasal region": "Носовая область", "Oral region": "Ротовая область", "Mental region": "Подбородочная область", "Buccal region": "Щёчная область",
  "Zygomatic region": "Скуловая область", "Infra-orbital region": "Подглазничная область", "Parotideomasseteric region": "Околоушно-жевательная область", "Popliteal fossa": "Подколенная ямка", "Cubital fossa": "Локтевая ямка",
  "Dorsum of hand": "Тыльная сторона кисти", "Dorsum of foot": "Тыльная сторона стопы", "Heel region": "Пяточная область", "Hip region": "Область тазобедренного сустава", "Presternal region": "Предгрудинная область",
  "Femoral triangle": "Бедренный треугольник", "Urogenital region": "Мочеполовая область", "Anal region": "Заднепроходная область", "Lateral malleolus": "Латеральная лодыжка", "Medial malleolus": "Медиальная лодыжка" };

export function ruName(n, side) {
  let r = EXACT[n] || SKIN[n] || ADJ_PL[n];
  if (!r) {
    let m;
    if ((m = n.match(/^Vertebra ([CTL])(\d+)$/))) r = `${m[2]}-й ${({ C: "шейный", T: "грудной", L: "поясничный" })[m[1]]} позвонок`;
    else if ((m = n.match(/^(\w+) rib$/)) && ORDF[m[1]]) r = `${ORDF[m[1]]} ребро`.replace("ое ребро", "ое ребро");
    else if ((m = n.match(/^Costal cartilage of (\w+) rib$/)) && ORD[m[1]]) r = `Рёберный хрящ ${ORD[m[1]]} ребра`;
    else if ((m = n.match(/^(\w+) (metacarpal|metatarsal) bone$/)) && ORDM[m[1]]) r = `${ORDM[m[1]]} ${m[2] === "metacarpal" ? "пястная" : "плюсневая"} кость`;
    else if ((m = n.match(/^(Proximal|Middle|Distal) phalanx of (\w+) finger of (hand|foot)$/))) r = `${({ Proximal: "Проксимальная", Middle: "Средняя", Distal: "Дистальная" })[m[1]]} фаланга ${ORD[cap(m[2])] || ""} пальца ${m[3] === "hand" ? "кисти" : "стопы"}`;
    else if ((m = n.match(/^(Upper|Lower) (.+)$/)) && /incisor|canine|molar|premolar/.test(m[2])) r = `Зуб ${m[1] === "Upper" ? "верхней" : "нижней"} челюсти: ${({ "medial incisor": "центральный резец", "lateral incisor": "боковой резец", canine: "клык", "first premolar": "первый премоляр", "second premolar": "второй премоляр", "first molar tooth": "первый моляр", "second molar tooth": "второй моляр" })[m[2]] || m[2]}`;
    else if ((m = n.match(/^(Anterior|Posterior|Lateral|Medial) region of (\w+)$/)) && REG_OF[m[2]]) r = `${REG[m[1]]} область ${REG_OF[m[2]]}`;
    else if ((m = n.match(/^(Right |Left )?(.+) (artery|vein)$/)) && ADJ[cap(m[2])]) r = `${m[1] ? (m[1] === "Right " ? "Правая " : "Левая ") : ""}${m[1] ? ADJ[cap(m[2])] : cap(ADJ[cap(m[2])])} ${m[3] === "artery" ? "артерия" : "вена"}`;
    else if ((m = n.match(/^(Right|Left) (.+)$/)) && (EXACT[cap(m[2])])) { r = EXACT[cap(m[2])]; side = m[1] === "Right" ? "r" : "l"; }
    else if ((m = n.match(/^(Right|Left) (.*)gyrus$/))) r = `Извилина коры большого мозга (${m[1] === "Right" ? "правое" : "левое"} полушарие)`;
  }
  if (r && side) r += side === "l" ? " (левая сторона)" : " (правая сторона)";
  return r || null;
}
function cap(s) { return s[0].toUpperCase() + s.slice(1); }
