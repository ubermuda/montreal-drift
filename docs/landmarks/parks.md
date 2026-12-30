# Compendium parks and outdoor facilities

The Compendium combines [outdoor leads](outdoors.tsv) with the Ville de Montréal
[Grands parcs, parcs d’arrondissements et espaces publics](https://donnees.montreal.ca/dataset/grands-parcs-parcs-d-arrondissements-et-espaces-publics)
dataset, adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The municipal inventory covers city boroughs. Coverage of other municipalities
on the island is partial. Neither the boundaries nor the derived points are legal surveys.

The December 21, 2026 table yielded 825 named park numbers. The index includes
Grand parc and Parc d’arrondissement records whose subtype begins with Parc,
including school and linear parks. It skips missing numbers, unnamed sites,
unvalidated records, roadside strips and unrelated public spaces. Other
historical leads remain available. The 655 matched sites retain their old IDs.
Unresolved name changes can leave separate leads for review.

Search by municipal number or paste an ID such as `park:mtl:0061-000`.
That alias resolves to `lead:L678`, Parc La Fontaine. A number groups multiple
polygons. The join uses a normalized name plus proximity within 100 metres
of a polygon or, for missing coordinates, the same borough. Reviewed spelling
and address exceptions are listed in the generator. Nearby schools, fields
and buildings can have their own IDs. Avoid joining by location alone.

A representative point inside the largest matched polygon is an **estimate**.
Existing lead coordinates take precedence. A park without a renderer assessment
has unknown presence. The separate local park, amenity and sports supplements
provide their own evidence through `loadOutdoorRows()`. Reuse the canonical
site or model ID when adding a component. Each field keeps its own ID.

## Refreshing the packaged snapshot

Use Python with pyproj and Shapely. Save the complete [municipal table](https://donnees.montreal.ca/api/3/action/datastore_search?resource_id=f34c3555-c285-4ef3-a55c-f0f5c440ad2d&limit=10000)
as data/parks-rows.json. The city links its
[public dashboard](https://mtl-gparcs.maps.arcgis.com/apps/dashboards/ddf15e68d0534051984473c8d0d9b85b)
to the [parks layer](https://services2.arcgis.com/Hc1GO2uRPLk6Rkn0/arcgis/rest/services/V_Parcs_analyse_Tous/FeatureServer/0).
Save the layer query responses ordered by OBJECTID using the following parameters,
increasing resultOffset by 2000 until exceededTransferLimit is false or absent.

```
where=1%3D1&outFields=*&resultRecordCount=2000&resultOffset=0&orderByFields=OBJECTID&outSR=2950&f=json
```

Run `python tools/park-index.py data/parks-rows.json data/poly0.json data/poly2000.json`.
The script joins the independent snapshots on NUM_INDEX and specific name.
Check the diff for ID changes and review the exception list before committing.
Rows contain number, municipal name, borough when known, x, z, subtype and
historical lead key. Only the compact table goes into the registry worker.
