"""Packs the published FaIR 1.4.1 calibration and scenario emissions for the browser.

Inputs are public repositories, cloned next to each other in SRC:
  FAIR/                      github.com/OMS-NetZero/FAIR
  scenariomip/               github.com/chrisroadmap/explore-extensions
  rcmip-corrected-nox.csv    from github.com/chrisroadmap/fair-calibrate (data/emissions)
  igcc/                      github.com/ClimateIndicator/data
usage: python build_climate_data.py SRC OUT
"""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
from fair.energy_balance_model import EnergyBalanceModel

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
EX = SRC / "FAIR/examples/data/calibrated_constrained_ensemble"
C7 = SRC / "scenariomip/data/fair-inputs"
YEARS = np.arange(1750, 2101)
DRIVEN = ["CO2 FFI", "CO2 AFOLU", "CH4", "N2O", "Sulfur", "BC", "OC", "NH3", "NOx", "VOC", "CO"]
PER_GT = {"CO2 FFI", "CO2 AFOLU", "N2O"}   # files hold Mt CO2 and kt N2O; FaIR wants Gt and Mt

par = pd.read_csv(EX / "calibrated_constrained_parameters_calibration1.4.1.csv", index_col=0)
cfg = pd.read_csv(EX / "species_configs_properties_calibration1.4.1.csv", index_col=0)
minor = [s for s in cfg.index if cfg.loc[s, "greenhouse_gas"] == 1 and s not in ("CO2", "CH4", "N2O")]
fgas = [s for s in minor if cfg.loc[s, "type"] == "f-gas"]

# ---- one row of floats per ensemble member -------------------------------------------------
cols = []
def add(name): cols.append(par[name].values)
for n in ("iirf_0", "iirf_uptake", "iirf_temperature", "iirf_airborne"): add(f"{n}[CO2]")
add("baseline_concentration[CO2]")
for g in ("CO2", "CH4", "N2O"):
    cols.append(par[f"forcing_scale[{g}]"].values * (1 + cfg.loc[g, "tropospheric_adjustment"]))
assert all(np.allclose(par[f"forcing_scale[{s}]"], par["forcing_scale[CFC-12]"]) for s in minor)
add("forcing_scale[CFC-12]")               # one scale shared by every minor gas in this calibration
EESC = "Equivalent effective stratospheric chlorine"
for s in ("BC", "OC", "Sulfur", "NOx", "VOC", "NH3", "CH4", "N2O", EESC): add(f"erfari_radiative_efficiency[{s}]")
for s in ("Sulfur", "BC", "OC"): add(f"aci_shape[{s}]")
add("aci_scale")
for s in ("CH4", "N2O", EESC, "CO", "VOC", "NOx"): add(f"ozone_radiative_efficiency[{s}]")
for s in ("Stratospheric water vapour", "Land use", "Volcanic", "Solar", "Light absorbing particles on snow and ice"):
    add(f"forcing_scale[{s}]")
ebm = np.zeros((len(par), 17)); ecs = []; tcr = []
for i, (_, r) in enumerate(par.iterrows()):
    m = EnergyBalanceModel([r[f"ocean_heat_capacity[{k}]"] for k in range(3)], [r[f"ocean_heat_transfer[{k}]"] for k in range(3)],
                           deep_ocean_efficacy=r["deep_ocean_efficacy"], forcing_4co2=r["forcing_4co2"], gamma_autocorrelation=r["gamma_autocorrelation"])
    A, b = m.eb_matrix_d, m.forcing_vector_d
    ebm[i] = np.r_[A[0, 0], A[1], A[2], A[3], b]
    m.emergent_parameters(); ecs.append(m.ecs); tcr.append(m.tcr)
cols += list(ebm.T)
# heat uptake needs the raw feedback, deep transfer and efficacy
cols += [par["ocean_heat_transfer[0]"].values, par["ocean_heat_transfer[2]"].values, par["deep_ocean_efficacy"].values]
cols += [np.array(ecs), np.array(tcr)]
M = np.stack(cols, 1).astype("<f4")
(OUT / "members.bin").write_bytes(M.tobytes())
print("members", M.shape, M.nbytes, "ECS", np.percentile(ecs, [5, 50, 95]).round(2), "TCR", np.percentile(tcr, [5, 50, 95]).round(2))

# ---- minor gases: same physics for every member, so their forcing is worked out once --------
AIR, ATMOS = 28.97, 5.1352e18
def per_emission(s): return 1 / (ATMOS / 1e18 * cfg.loc[s, "molecular_weight"] / AIR)   # ppt per kt
def minor_series(E):
    conc = {}
    for s in minor:
        c = cfg.loc[s]; x = min(c["iirf_0"], 100) / c["g1"]
        # near-permanent gases overflow exp(); like FaIR, treat their lifetime as unscaled
        alpha = c["g0"] * np.exp(x) if x < 700 else 1.0
        rate = 1 / (alpha * c["unperturbed_lifetime0"])
        box, out = 0.0, [c["baseline_concentration"]]
        for e in E[s]:
            box = (e - c["baseline_emissions"]) / rate * (1 - np.exp(-rate)) + box * np.exp(-rate)
            out.append(c["baseline_concentration"] + per_emission(s) * box)
        conc[s] = np.array(out)
    F = lambda names: sum((conc[s] - cfg.loc[s, "forcing_reference_concentration"]) * cfg.loc[s, "greenhouse_gas_radiative_efficiency"] * 1e-3
                          * (1 + cfg.loc[s, "tropospheric_adjustment"]) for s in names)
    eesc = sum((cfg.loc[s, "cl_atoms"] + 45 * cfg.loc[s, "br_atoms"]) * conc[s] * cfg.loc[s, "fractional_release"] for s in minor)
    eesc[0] = cfg.loc[EESC, "baseline_concentration"]
    return F([s for s in minor if s not in fgas]), F(fgas), eesc

# ---- scenarios --------------------------------------------------------------------------------
c7 = pd.read_csv(C7 / "emissions_1750-2500.csv")
rc = pd.read_csv(SRC / "rcmip-corrected-nox.csv").rename(columns=str.lower)
yc = [f"{y}.5" for y in YEARS]
def cmip7(s):
    d = c7[c7.scenario == s].set_index("variable")
    return {v: d.loc[v, yc].values.astype(float) / (1000 if v in PER_GT else 1) for v in DRIVEN + minor}
hist = cmip7("M")
def ssp(s):
    d = rc[(rc.scenario == s) & (rc.region == "World")].set_index("variable"); out = {}
    ys = [c for c in d.columns if c[:4].isdigit()]; x = np.array([float(c[:4]) for c in ys])
    alias = {"CO2 FFI": "CO2|Energy and Industrial Processes", "CO2 AFOLU": "CO2|AFOLU"}
    for v in DRIVEN + minor:
        y = d.loc["Emissions|" + alias.get(v, v), ys].values.astype(float); ok = ~np.isnan(y)
        e = np.interp(YEARS, x[ok], y[ok]) / (1000 if v in PER_GT else 1)
        e[:2015 - 1750] = hist[v][:2015 - 1750]; out[v] = e
    return out
r6 = lambda a, n=5: [float(f"{x:.{n}g}") for x in a]
SPLIT = {"cmip7": 2024, "ssp": 2015}
scen = {}
for kind, names, fn in (("ssp", ["ssp119", "ssp126", "ssp245", "ssp370", "ssp585"], ssp), ("cmip7", ["VL", "LN", "L", "ML", "M", "H", "HL"], cmip7)):
    for s in names:
        E = fn(s); ods, fg, eesc = minor_series(E); k = SPLIT[kind] - 1750
        scen[s] = {"from": SPLIT[kind], "e": {v: r6(E[v][k:]) for v in DRIVEN}, "ods": r6(ods[k + 1:]), "fgas": r6(fg[k + 1:]), "eesc": r6(eesc[k + 1:])}
        if s == "M": H = (ods, fg, eesc)
vs = pd.read_csv(EX / "volcanic_solar.csv", encoding="utf-8-sig"); b = [str(y) for y in range(1750, 2102)]
pick = lambda k: vs[(vs.Variable == k) & (vs.Scenario == "medium-extension")][b].values[0].astype(float)
nh = 2024 - 1750
history = {"from": 1750, "e": {v: r6(hist[v][:nh]) for v in DRIVEN}, "ods": r6(H[0][:nh + 1]), "fgas": r6(H[1][:nh + 1]), "eesc": r6(H[2][:nh + 1], 6)}
const = {
    "co2": {"a": cfg.loc["CO2", [f"partition_fraction{k}" for k in range(4)]].tolist(), "tau": cfg.loc["CO2", [f"unperturbed_lifetime{k}" for k in range(4)]].tolist(),
            "g0": cfg.loc["CO2", "g0"], "g1": cfg.loc["CO2", "g1"], "ref": cfg.loc["CO2", "forcing_reference_concentration"], "ppm": 1 / (ATMOS / 1e18 * 44.009 / AIR)},
    "baseE": {v: cfg.loc[v, "baseline_emissions"] for v in DRIVEN},
    "landuse": cfg.loc["CO2 AFOLU", "land_use_cumulative_emissions_to_forcing"], "lapsi": cfg.loc["BC", "lapsi_radiative_efficiency"],
    "h2o": cfg.loc["CH4", "h2o_stratospheric_factor"], "o3T": cfg.loc["Ozone", "forcing_temperature_feedback"], "volcEff": cfg.loc["Volcanic", "forcing_efficacy"],
    "eesc0": cfg.loc[EESC, "baseline_concentration"]}
for g, k in (("ch4", "CH4"), ("n2o", "N2O")):
    c = cfg.loc[k]
    const[g] = {"tau": c["unperturbed_lifetime0"], "c0": c["baseline_concentration"], "ref": c["forcing_reference_concentration"], "ppb": 1 / (ATMOS / 1e18 * c["molecular_weight"] / AIR) }
    if g == "n2o": const[g]["alpha"] = c["g0"] * np.exp(c["iirf_0"] / c["g1"])
const["ch4sens"] = {v: cfg.loc[v, "ch4_lifetime_chemical_sensitivity"] for v in ("NOx", "VOC", "CH4", "N2O", EESC)}
const["ch4sens"]["T"] = cfg.loc["CH4", "lifetime_temperature_sensitivity"]
obs = pd.read_csv(SRC / "igcc/data/CDS/csv/temperature-observed_global_igcc-assessment_synthesis_annual-mean-timeseries_IGCC-2025a.csv")
ppm = pd.read_csv(SRC / "igcc/data/CDS/csv/ghg-concentration_global_igcc-assessment_synthesis_annual-mean-timeseries_IGCC-2025a.csv")
out = {"driven": DRIVEN, "members": len(par), "width": M.shape[1], "const": const, "history": history, "scenarios": scen,
       "volcanic": r6(pick("Volcanic")), "solar": r6(pick("Solar")),
       "observed": {"from": int(obs.time[0]), "T": [round(float(x), 3) for x in obs.gmst_anomaly]},
       "observedCO2": {str(int(y)): round(float(c), 1) for y, c in zip(ppm.time, ppm.CO2) if y >= 1850}}
(OUT / "climate.json").write_text(json.dumps(out, separators=(",", ":"), default=float))
print("climate.json", (OUT / "climate.json").stat().st_size)
