from .models import Colony, ColonyResources, FleetAsset, Mission, Operator


OUTPOSTS = [
    ("Borealis Station", "Planum Boreum", 580, 125, "Polar Echo", "Trace ice depth along the seasonal cap."),
    ("Elysium Base", "Elysium Planitia", 640, 210, "Lava Tube Sweep", "Map stable entrances for radiation shelters."),
    ("Utopia Depot", "Utopia Planitia", 480, 330, "Depot Resupply", "Move spare filters from the landing pad to stores."),
    ("Gale Laboratory", "Gale Crater", 775, 190, "Clay Sample Run", "Collect sealed sediment cores at the crater rim."),
    ("Noctis Array", "Noctis Labyrinthus", 420, 152, "Ridge Relay Service", "Deliver batteries to the canyon relay tower."),
    ("Hellas South", "Hellas Planitia", 365, 85, "Basin Dust Survey", "Measure dust accumulation at the lowland gauges."),
    ("Arcadia Relay", "Arcadia Planitia", 690, 272, "Ice Lens Test", "Check the shallow ice seams before extraction."),
    ("Tharsis Workshop", "Tharsis Rise", 520, 305, "Crate Shuttle", "Move pressure valve crates to the service garage."),
    ("Isidis Port", "Isidis Planitia", 810, 445, "Landing Zone Review", "Survey the marker lights on the approach corridor."),
]


def seed_network(db, *, upgraded):
    if upgraded:
        ares = db.get(Colony, 1)
    else:
        ares = Colony(
            name="Ares Outpost", region="Valles Marineris",
            resources=ColonyResources(energy=720, credits=360),
        )
        db.add(ares)
        db.flush()

    scout, mapper, drill, carrier, relay = [
        FleetAsset(colony_id=ares.id, name=name, kind=kind, status=status, description=description)
        for name, kind, status, description in [
            ("Pathfinder Rover", "rover", "ready", "Long-range surface vehicle with a stereo camera mast."),
            ("Kestrel Drone", "drone", "ready", "Low-altitude imaging for ridge and route surveys."),
            ("Core Drill M-04", "rig", "ready", "Mobile drill for sealed regolith core samples."),
            ("Atlas Hauler", "hauler", "ready", "Pressurized carrier for water and oxygen supplies."),
            ("Beacon Drone", "drone", "maintenance", "Relay drone awaiting a rotor inspection."),
        ]
    ]

    ares_missions = [
        ("North Ridge Survey", "exploration", "active", 85, 140,
         "Map the northern escarpment and record candidate relay sites.", [scout, mapper]),
        ("Ice Core Recovery", "mining", "planned", 120, 230,
         "Extract sealed cores beneath the east basin for water yield analysis.", [drill, scout]),
        ("Habitat Supply Run", "delivery", "planned", 65, 105,
         "Deliver oxygen canisters and emergency rations to Habitat C.", [carrier]),
        ("Western Relay Calibration", "exploration", "completed", 45, 110,
         "Verify relay coverage on the western approach to Ares Outpost.", [scout, mapper]),
        ("Beacon Recovery", "delivery", "cancelled", 35, 75,
         "Recover a survey beacon from the old perimeter before the next storm.", [relay]),
    ]
    for title, kind, status, cost, reward, description, assets in ares_missions:
        db.add(Mission(
            colony_id=ares.id, title=title, description=description, mission_type=kind,
            status="planned" if upgraded else status, energy_cost=cost, reward_credits=reward, assets=assets,
        ))

    for name, region, energy, credits, title, description in OUTPOSTS:
        colony = Colony(name=name, region=region, resources=ColonyResources(energy=energy, credits=credits))
        db.add(colony)
        db.flush()
        call_sign = name.split()[0]
        surveyor = FleetAsset(
            colony_id=colony.id, name=f"{call_sign} Survey Rover", kind="rover", status="ready",
            description=f"Multi-purpose ground survey vehicle based at {name}.",
        )
        transport = FleetAsset(
            colony_id=colony.id, name=f"{call_sign} Cargo Hauler", kind="hauler", status="ready",
            description=f"Cargo vehicle for local supply routes around {region}.",
        )
        delivery = title in {"Depot Resupply", "Ridge Relay Service", "Crate Shuttle"}
        db.add(transport)
        db.add(Mission(
            colony_id=colony.id, title=title, description=description,
            mission_type="delivery" if delivery else "exploration", status="planned",
            energy_cost=45 if delivery else 70, reward_credits=90 if delivery else 130,
            assets=[transport if delivery else surveyor],
        ))
        db.add(surveyor)

    # Reserve names for the simulated operations roster without preset login credentials.
    db.add_all(Operator(username=username) for username in [
        "ares-dispatch", "borealis-watch", "elysium-lead", "utopia-logistics", "gale-research",
        "noctis-comms", "hellas-survey", "arcadia-drilling", "tharsis-repair", "isidis-traffic",
    ])
