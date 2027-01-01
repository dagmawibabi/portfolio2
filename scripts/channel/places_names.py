"""Hand-curated place list for /places (read by build_places.py).

Each place says how posts are matched to it (hashtags and/or explicit post ids) and how to
locate it: exact coordinates shared in the channel, Nominatim queries to try in order, and an
`area` (neighbourhood) used both as a filter and as an approximate fallback pin.

Precision over recall: posts that only *show* a far-away place (wallpapers, TikToks), the
channel's tag index, app announcements, and anything hinting at a private home are excluded.
"""

ADDIS = 'Addis Ababa'

# key: dict(name, kind, area, city, tags, ids, coords, queries, note)
PLACES = {
    # ------------------------------------------------------------ food & drink
    'la-morena': dict(name='La Morena', kind='restaurant', area='Bole', tags={'lamonera', 'lamorena'},
                      ids={39229}, coords=(8.998641, 38.739952), note='Mexican taqueria'),
    'pizza-corner': dict(name='Pizza Corner', kind='restaurant', area='Piassa', tags={'pizzacorner'},
                         coords=(9.038588, 38.755426), note='Vintage spot for lasagna'),
    'chanoly': dict(name='Chanoly Noodle', kind='restaurant', area=None, ids={13321, 13331},
                    nogeo=True, note='Branch not named in the posts'),
    'chanoly-vatican': dict(name='Chanoly at Vatican', kind='restaurant', area='Vatican', ids={26932},
                            queries=['Mela Building, Egypt Street, Addis Ababa']),
    'monarch': dict(name='Monarch Parkview Hotel', kind='hotel', area='Kazanchis', tags={'monarchparkviewhotel'},
                    coords=(9.02703, 38.750218)),
    'bgs-summit': dict(name='BGS Poultry Farm', kind='restaurant', area='Summit', tags={'bgspoultryfarm'},
                       note='Shawarma'),
    'bgs-meskel': dict(name='BGS at Meskel Square', kind='restaurant', area='Meskel Square', tags={'bgs'},
                       note='Rooftop'),
    'amrogn': dict(name='Amrogn Chicken', kind='restaurant', area='4 Kilo', tags={'amrognchicken'},
                   queries=['Ambassador Mall, Addis Ababa'], note='Ground floor of Ambassador Mall'),
    'koba': dict(name='Koba Patisserie & Bakery', kind='café', area=None, tags={'koba'},
                 queries=['Koba Patisserie, Addis Ababa', 'Koba Bakery, Addis Ababa']),
    'coffee-city': dict(name='Coffee City', kind='café', area='Wello Sefer', tags={'coffeecity'},
                        queries=['Coffee City, Wello Sefer, Addis Ababa']),
    'ice-king': dict(name='Ice King', kind='dessert', area='Wello Sefer', tags={'iceking'},
                     note='Beside Coffee City'),
    'national-hotel': dict(name='National Hotel', kind='restaurant', area='Piassa', tags={'nationalhotel'},
                           queries=['National Hotel, Addis Ababa']),
    'bella-pasta': dict(name='Bella Pasta and Pizza', kind='restaurant', area='Bisrate Gebriel',
                        tags={'bellapastaandpizza'}, queries=['Bella Pasta, Addis Ababa']),
    'kefyalew': dict(name='Kefyalew Building', kind='café', area=None, tags={'kefyalewbuilding'},
                     note='Desserts, with an ice cream place nearby'),
    'maleda': dict(name='Maleda Restaurant', kind='restaurant', area=None, ids={27943},
                   queries=['Maleda Restaurant, Addis Ababa']),
    'tutu': dict(name='Tutu Noodles', kind='restaurant', area=None, tags={'tutunoodles'},
                 queries=['Tutu Noodles, Addis Ababa']),
    'sambusa-ga': dict(name='Sambusa-Ga', kind='restaurant', area=None, ids={28953}),
    'fili': dict(name='Fili Coffee', kind='café', area='Lafto', tags={'filicoffee'},
                 queries=['Fili Coffee, Addis Ababa']),
    'zero-degrees': dict(name='Zero Degrees', kind='dessert', area='Bisrate Gebriel', tags={'zerodegrees'},
                         queries=['Africa Insurance, Bisrate Gebriel, Addis Ababa'],
                         note='Inside the Africa Insurance building'),
    'reality-plaza': dict(name='Reality Plaza cookie shop', kind='dessert', area=None, ids={31928},
                          queries=['Reality Plaza, Addis Ababa']),
    'little-italy': dict(name='Little Italy', kind='restaurant', area='Bole', tags={'littleitaly'},
                         queries=['Little Italy, Bole, Addis Ababa', 'Dembel City Center, Addis Ababa'],
                         note='Around Dembel'),
    'tian-tian': dict(name='Tian Tian Chinese Restaurant', kind='restaurant', area=None,
                      tags={'tiantianrestaurant'}, queries=['Tian Tian Restaurant, Addis Ababa']),
    'louvre': dict(name='Louvre Grand Hotel & Restaurant', kind='hotel', area=None,
                   tags={'louvregrandhotelandrestaurant'}, queries=['Louvre Grand Hotel, Addis Ababa']),
    'totot': dict(name='Totot', kind='restaurant', area=None, tags={'totot'},
                  queries=['Totot Traditional Restaurant, Addis Ababa', 'Totot, Addis Ababa'],
                  note='Traditional food'),
    'union': dict(name='Union Restaurant', kind='restaurant', area=None, tags={'uniomrestaurant'},
                  queries=['Union Restaurant, Addis Ababa']),
    'tryst': dict(name='Tryst', kind='café', area=None, tags={'tryst'}),
    'yod-abyssinia': dict(name='Yod Abyssinia', kind='restaurant', area='Bole', tags={'yodabyssinia'},
                          queries=['Yod Abyssinia, Addis Ababa'], note='Cultural restaurant'),

    # ------------------------------------------------------------ hotels, malls, hangouts
    'azzeman': dict(name='Azzeman Hotel', kind='hotel', area=None, tags={'azzemanhotel'},
                    queries=['Azzeman Hotel, Addis Ababa']),
    'ambassador-mall': dict(name='Ambassador Mall', kind='mall', area='4 Kilo', tags={'ambassadormall'},
                            queries=['Ambassador Mall, Addis Ababa']),
    'gast': dict(name='Gast Mall', kind='mall', area=None, tags={'gast'},
                 queries=['Gast Mall, Addis Ababa']),
    'garad-cinema': dict(name='Garad Cinema', kind='venue', area='Wello Sefer', tags={'garadcinema'},
                         queries=['Garad City Center, Addis Ababa'],
                         note='Cinema, with food and basement parking'),
    'zefmesh': dict(name='Zefmesh Mall', kind='mall', area='Megenagna', ids={23312},
                    queries=['Zefmesh Grand Mall, Addis Ababa', 'Zefmesh, Addis Ababa'],
                    note='Guitar shop on the 3rd floor'),
    'bole-rock': dict(name='Bole Rock', kind='activity', area='Bole', tags={'bolerock'},
                      note='Gym, spa and massage'),
    'the-park': dict(name='The Park', kind='park', area='Bole', tags={'thepark'}),
    'go-kart': dict(name='Addis Go-Kart', kind='activity', area='Bisrate Gebriel', tags={'addisgokart'},
                    queries=['Africa Insurance, Bisrate Gebriel, Addis Ababa'],
                    note='African Insurance building, basement level 3'),
    'kazanchis-park': dict(name='A park in Kazanchis', kind='park', area='Kazanchis', ids={41629},
                           note='The owner forgot its name'),

    # ------------------------------------------------------------ culture & landmarks
    'zoma': dict(name='Zoma Museum', kind='museum', area='Mekanisa', tags={'zomamuseum'}, ids={38690},
                 queries=['Zoma Museum, Addis Ababa']),
    'science-museum': dict(name='Addis Ababa Science Museum', kind='museum', area='Arat Kilo', ids={7075, 7085},
                           queries=['Science Museum, Addis Ababa', 'Addis Ababa Science Museum']),
    'adwa': dict(name='Adwa Victory Memorial', kind='landmark', area='Piassa', tags={'adewa'},
                 queries=['Adwa Victory Memorial, Addis Ababa', 'Adwa Museum, Addis Ababa'],
                 note='Post says "the new Adewa building"'),
    'national-theatre': dict(name='National Theatre', kind='venue', area='Churchill Avenue',
                             tags={'nationaltheatre'}, queries=['National Theatre, Addis Ababa']),
    'videobet': dict(name='VideoBet', kind='venue', area=None, tags={'videobet'}, note='Screening room'),
    'gulele': dict(name='Gulele Botanical Garden', kind='park', area='Gulele', tags={'gulelebotanicalgarden'},
                   queries=['Gulele Botanic Garden, Addis Ababa', 'Gullele Botanic Garden']),
    'shiro-meda': dict(name='Shiro Meda', kind='landmark', area='Shiro Meda', ids={39663},
                       queries=['Shiro Meda, Addis Ababa']),
    'teferi-mekonnen': dict(name='Teferi Mekonnen Polytechnic College', kind='campus', area='Arat Kilo', ids={42954},
                            queries=['Teferi Mekonnen, Addis Ababa', 'Teferi Mekonnen School, Addis Ababa']),
    'aastu': dict(name='AASTU', kind='campus', area='Kilinto', match='aastu+dailylife',
                  queries=['Addis Ababa Science and Technology University'],
                  note='Addis Ababa Science and Technology University, where he studied'),

    # ------------------------------------------------------------ churches & community venues
    'acla': dict(name='Addis Christian Living Assembly', kind='church', area='Kazanchis', tags={'acla'},
                 note='ACLA, his home church'),
    'halwot': dict(name='Halwot Emmanuel United Church', kind='church', area=None, tags={'halwotemmanuel'},
                   queries=['Halwot Emmanuel Church, Addis Ababa', 'Halwot Emmanuel, Addis Ababa']),
    'fbi-church': dict(name='FBI Church', kind='church', area=None, tags={'fbichurch'}),
    'christ-mission': dict(name='Christ Mission Church', kind='church', area=None, tags={'christmission'}),
    'yougo': dict(name='YouGo Church', kind='church', area=None, tags={'yougochurch'},
                  only={6505, 6510, 6513, 6520}, note='Worship night'),
    'gara': dict(name='Gara Innovation Hub', kind='venue', area='Megenagna', tags={'greatcommission'},
                 note='Great Commission office'),

    # ------------------------------------------------------------ beyond the city
    'addis': dict(name='Addis Ababa', kind='city', area=None, ids={8888, 33249, 7460},
                  coords=(9.0300, 38.7469), note='The city itself'),
    'halala-kela': dict(name='Halala Kela', kind='nature', area='Dawro', city='Dawro, Ethiopia',
                        tags={'halalakela', 'halalkela'}, queries=['Halala Kela, Ethiopia', 'Halala Kella Resort'],
                        fallback='Tarcha, Ethiopia', note='Resort and scenery in the Dawro zone'),
}

# Never shown: tag index, app announcement, wallpaper/TikTok of far places, posts without an
# identifiable place, and a post that names the owner's home neighbourhood.
EXCLUDE = {8757, 38169, 23800, 18681, 16361, 14635, 22181, 28513}

# Neighbourhood centres for places Nominatim can't find (pins marked approximate).
AREA_QUERIES = {
    'Bole': 'Bole, Addis Ababa', 'Piassa': 'Piassa, Addis Ababa', 'Kazanchis': 'Kazanchis, Addis Ababa',
    'Summit': 'Summit, Addis Ababa', 'Meskel Square': 'Meskel Square, Addis Ababa',
    '4 Kilo': 'Arat Kilo, Addis Ababa', 'Arat Kilo': 'Arat Kilo, Addis Ababa',
    'Wello Sefer': 'Wello Sefer, Addis Ababa', 'Bisrate Gebriel': 'Bisrate Gebriel, Addis Ababa',
    'Lafto': 'Lafto, Addis Ababa', 'Megenagna': 'Megenagna, Addis Ababa', 'Mekanisa': 'Mekanisa, Addis Ababa',
    'Gulele': 'Gulele, Addis Ababa', 'Shiro Meda': 'Shiro Meda, Addis Ababa', 'Vatican': 'Vatican, Addis Ababa',
    'Churchill Avenue': 'Churchill Avenue, Addis Ababa', 'Kilinto': 'Kilinto, Addis Ababa',
}
