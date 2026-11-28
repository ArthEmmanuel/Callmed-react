import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { apiRequest } from "../../src/mobile/api";
import { ActionButton, Card, Field, Heading, Notice, Page } from "../../src/mobile/components";
import { useSession } from "../../src/mobile/SessionContext";
import { theme } from "../../src/mobile/theme";
import { getTomorrowDate } from "../../src/mobile/dates";
import { appointmentRequestKey, createRequestId } from "../../src/utils/requestId";
import * as Location from "expo-location";

export default function HomeScreen() {
  const { user } = useSession();
  const isPatient = user?.tipo === "paciente";
  const [specialties, setSpecialties] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [modalities, setModalities] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [location, setLocation] = useState("");
  const [modality, setModality] = useState("");
  const [period, setPeriod] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [coordinates, setCoordinates] = useState(null);
  const [radiusKm, setRadiusKm] = useState("");
  const [genderPreference, setGenderPreference] = useState("");
  const [genderMandatory, setGenderMandatory] = useState(false);
  const [sortBy, setSortBy] = useState("relevance");
  const [date, setDate] = useState(getTomorrowDate);
  const [results, setResults] = useState([]);
  const [pagination, setPagination] = useState({
    pagina: 1,
    por_pagina: 10,
    total: 0,
    total_paginas: 0,
  });
  const [availability, setAvailability] = useState({});
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [selectedSlots, setSelectedSlots] = useState({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [bookingId, setBookingId] = useState(null);
  const [bookingMessage, setBookingMessage] = useState("");
  const appointmentRequestIdsRef = useRef(new Map());
  const searchRequestIdRef = useRef(0);
  const searchBusyRef = useRef(false);

  useEffect(() => {
    let active = true;
    const requests = [
      apiRequest("/catalogo/especialidades").then((records) => {
        if (active && Array.isArray(records)) {
          setSpecialties(records.filter((item) => item?.nome));
        }
      }),
      apiRequest("/clinicas").then((records) => {
        if (active && Array.isArray(records)) {
          setClinics(
            records.filter(
              (item) =>
                item?.id != null &&
                (item.nome || item.name) &&
                String(item.status || "ativo").toLocaleLowerCase("pt-BR") === "ativo",
            ),
          );
        }
      }),
      apiRequest("/medicos").then((records) => {
        if (!active || !Array.isArray(records)) return;
        const values = records
          .flatMap((doctor) =>
            Array.isArray(doctor.modalidade)
              ? doctor.modalidade
              : [doctor.modalidade],
          )
          .filter((value) => typeof value === "string" && value.trim());
        setModalities(
          [...new Map(
            values.map((value) => [
              value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR"),
              value.trim(),
            ]),
          ).values()].sort((left, right) => left.localeCompare(right, "pt-BR")),
        );
      }),
    ];
    Promise.all(requests).catch((requestError) => {
      if (active) setError(requestError.message);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!results.length || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setAvailability({});
      return undefined;
    }
    let active = true;
    setAvailabilityLoading(true);
    Promise.all(
      results.map(async (doctor) => {
        try {
          const query = new URLSearchParams({ data: date });
          const result = await apiRequest(
            `/medicos/${encodeURIComponent(doctor.id)}/disponibilidade?${query}`,
          );
          return [doctor.id, result];
        } catch (requestError) {
          return [doctor.id, { error: requestError.message, horarios: [] }];
        }
      }),
    )
      .then((entries) => {
        if (active) setAvailability(Object.fromEntries(entries));
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });
    return () => { active = false; };
  }, [date, results]);

  function clearSearchResults() {
    searchRequestIdRef.current += 1;
    searchBusyRef.current = false;
    setBusy(false);
    setResults([]);
    setAvailability({});
    setSelectedSlots({});
    setMessage("");
    setError("");
    setBookingMessage("");
    setPagination({
      pagina: 1,
      por_pagina: 10,
      total: 0,
      total_paginas: 0,
    });
  }

  function changeSearchFilter(setter, value) {
    setter(value);
    clearSearchResults();
  }

  async function requestCurrentLocation() {
    setError("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setError(
          "Localização não autorizada. Você pode informar cidade ou bairro manualmente.",
        );
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCoordinates({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
      clearSearchResults();
    } catch (requestError) {
      setError(
        "Não foi possível obter sua localização. Informe cidade ou bairro manualmente.",
      );
    }
  }

  async function search(page = 1) {
    if (searchBusyRef.current) return;
    setError("");
    setMessage("");
    setBookingMessage("");
    if (
      !selectedSpecialty &&
      !doctorName.trim() &&
      !clinicId &&
      !location.trim() &&
      !modality &&
      !period &&
      !neighborhood.trim() &&
      !coordinates &&
      !radiusKm &&
      !genderPreference
    ) {
      setError("Informe um médico, especialidade, clínica ou localização.");
      return;
    }
    searchBusyRef.current = true;
    const requestId = ++searchRequestIdRef.current;
    setResults([]);
    setAvailability({});
    setPagination({
      pagina: 1,
      por_pagina: 10,
      total: 0,
      total_paginas: 0,
    });
    setBusy(true);
    try {
      const response = await apiRequest("/matchmaking", {
        method: "POST",
        body: JSON.stringify({
          modo: "busca_tradicional",
          pacienteId: user.id,
          ...(selectedSpecialty ? { especialidade: selectedSpecialty } : {}),
          ...(doctorName.trim() ? { medico: doctorName.trim() } : {}),
          ...(clinicId ? { clinicaId: clinicId } : {}),
          ...(location.trim() ? { localizacao: location.trim() } : {}),
          ...(modality ? { modalidade: modality } : {}),
          ...(period ? { periodo: period } : {}),
          ...(date ? { data: date } : {}),
          ...(neighborhood.trim() ? { bairro: neighborhood.trim() } : {}),
          ...(coordinates ? { latitude: coordinates.latitude, longitude: coordinates.longitude } : {}),
          ...(radiusKm ? { raioKm: radiusKm } : {}),
          ...(genderPreference ? { generoProfissional: genderPreference } : {}),
          generoObrigatorio: genderMandatory,
          pagina: page,
          porPagina: 10,
          ordenacao: sortBy,
        }),
      });
      if (requestId !== searchRequestIdRef.current) return;
      const nextResults = Array.isArray(response?.recomendacoes)
        ? response.recomendacoes
        : [];
      setResults(nextResults);
      setSelectedSlots({});
      setPagination(
        response?.paginacao || {
          pagina: page,
          por_pagina: 10,
          total: nextResults.length,
          total_paginas: nextResults.length ? 1 : 0,
        },
      );
      setMessage(
        nextResults.length
          ? response?.triagem?.mensagem || "Resultados encontrados para sua busca."
          : "Não encontramos profissionais para esses filtros. Tente outro nome, especialidade, clínica, modalidade ou localização.",
      );
    } catch (requestError) {
      if (requestId === searchRequestIdRef.current) {
        setError(requestError.message);
        setResults([]);
      }
    } finally {
      if (requestId === searchRequestIdRef.current) {
        searchBusyRef.current = false;
        setBusy(false);
      }
    }
  }

  async function book(doctor, slot) {
    if (!slot?.hora) return;
    setError("");
    setBookingMessage("");
    setBookingId(doctor.id);
    const requestKey = appointmentRequestKey(user.id, doctor.id, date, slot);
    const clientRequestId =
      appointmentRequestIdsRef.current.get(requestKey) || createRequestId();
    appointmentRequestIdsRef.current.set(requestKey, clientRequestId);
    try {
      await apiRequest("/agendamentos", {
        method: "POST",
        body: JSON.stringify({
          pacienteId: user.id,
          medicoId: doctor.id,
          data: date,
          hora: slot.hora,
          clinicaId: slot.clinicaId,
          clientRequestId,
        }),
      });
      appointmentRequestIdsRef.current.delete(requestKey);
      setBookingMessage(`Solicitação enviada para ${doctor.nome} em ${date} às ${slot.hora}. Aguarde a confirmação da clínica ou do profissional.`);
      const refreshed = await apiRequest(
        `/medicos/${encodeURIComponent(doctor.id)}/disponibilidade?data=${encodeURIComponent(date)}`,
      );
      setAvailability((currentAvailability) => ({
        ...currentAvailability,
        [doctor.id]: refreshed,
      }));
    } catch (requestError) {
      setError(requestError.message);
      try {
        const refreshed = await apiRequest(
          `/medicos/${encodeURIComponent(doctor.id)}/disponibilidade?data=${encodeURIComponent(date)}`,
        );
        setAvailability((currentAvailability) => ({
          ...currentAvailability,
          [doctor.id]: refreshed,
        }));
      } catch {}
    } finally {
      setBookingId(null);
    }
  }

  if (!isPatient) {
    return (
      <Page>
        <Heading eyebrow="CALLMED" title="Área profissional" description="Acompanhe os atendimentos vinculados ao seu perfil." />
      </Page>
    );
  }

  return (
    <Page>
      <Heading
        eyebrow="CALLMED"
        title={`Olá, ${user?.nome?.trim()?.split(/\s+/)[0] || "bem-vindo(a)"}.`}
        description="Busque diretamente no diretório de profissionais cadastrados."
      />
      <Card>
        <Text style={styles.sectionTitle}>Busca tradicional</Text>
        <Text style={styles.helper}>Esta busca usa os filtros informados e não analisa sintomas nem apresenta recomendações da IA.</Text>
        <Field label="Médico ou profissional" onChangeText={(value) => changeSearchFilter(setDoctorName, value)} placeholder="Nome cadastrado" value={doctorName} />
        <Text style={styles.fieldLabel}>Especialidade</Text>
        <View style={styles.specialties}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !selectedSpecialty }}
            onPress={() => changeSearchFilter(setSelectedSpecialty, "")}
            style={[styles.specialtyChip, !selectedSpecialty && styles.selectedSpecialtyChip]}
          >
            <Text style={styles.chipText}>Todas</Text>
          </Pressable>
          {specialties.map((item) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: selectedSpecialty === String(item.id ?? item.nome) }}
              key={item.id || item.nome}
              onPress={() => changeSearchFilter(setSelectedSpecialty, String(item.id ?? item.nome))}
              style={[styles.specialtyChip, selectedSpecialty === String(item.id ?? item.nome) && styles.selectedSpecialtyChip]}
            >
              <Text style={styles.chipText}>{item.nome}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.fieldLabel}>Clínica</Text>
        <View style={styles.specialties}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !clinicId }}
            onPress={() => changeSearchFilter(setClinicId, "")}
            style={[styles.specialtyChip, !clinicId && styles.selectedSpecialtyChip]}
          >
            <Text style={styles.chipText}>Todas</Text>
          </Pressable>
          {clinics.map((item) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: clinicId === String(item.id) }}
              key={item.id}
              onPress={() => changeSearchFilter(setClinicId, String(item.id))}
              style={[styles.specialtyChip, clinicId === String(item.id) && styles.selectedSpecialtyChip]}
            >
              <Text style={styles.chipText}>{item.nome || item.name}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Localização" onChangeText={(value) => changeSearchFilter(setLocation, value)} placeholder="Cidade ou região" value={location} />
        <Field
          label="Bairro ou região"
          onChangeText={(value) => changeSearchFilter(setNeighborhood, value)}
          placeholder="Ex.: Boa Viagem"
          value={neighborhood}
        />
        <ActionButton
          label={coordinates ? "Localização atual autorizada" : "Usar localização atual"}
          onPress={requestCurrentLocation}
          secondary
        />
        <Text style={styles.fieldLabel}>Raio aproximado</Text>
        <View style={styles.specialties}>
          {[
            ["", "Qualquer distância"],
            ["5", "Até 5 km"],
            ["10", "Até 10 km"],
            ["25", "Até 25 km"],
            ["50", "Até 50 km"],
          ].map(([value, label]) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: radiusKm === value }}
              key={value || "qualquer"}
              onPress={() => changeSearchFilter(setRadiusKm, value)}
              style={[styles.specialtyChip, radiusKm === value && styles.selectedSpecialtyChip]}
            >
              <Text style={styles.chipText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.fieldLabel}>Preferência por profissional</Text>
        <View style={styles.specialties}>
          {[
            ["", "Não informar"],
            ["feminino", "Prefiro profissional mulher"],
            ["masculino", "Prefiro profissional homem"],
          ].map(([value, label]) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: genderPreference === value }}
              key={value || "sem-preferencia"}
              onPress={() => {
                changeSearchFilter(setGenderPreference, value);
                if (!value) setGenderMandatory(false);
              }}
              style={[styles.specialtyChip, genderPreference === value && styles.selectedSpecialtyChip]}
            >
              <Text style={styles.chipText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {genderPreference ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: genderMandatory }}
            onPress={() => {
              setGenderMandatory((current) => !current);
              clearSearchResults();
            }}
            style={[styles.specialtyChip, genderMandatory && styles.selectedSpecialtyChip]}
          >
            <Text style={styles.chipText}>
              {genderMandatory
                ? "Somente esta preferência"
                : "Priorizar esta preferência"}
            </Text>
          </Pressable>
        ) : null}
        <Text style={styles.fieldLabel}>Modalidade</Text>
        <View style={styles.specialties}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !modality }}
            onPress={() => changeSearchFilter(setModality, "")}
            style={[styles.specialtyChip, !modality && styles.selectedSpecialtyChip]}
          >
            <Text style={styles.chipText}>Todas</Text>
          </Pressable>
          {modalities.map((item) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: modality === item }}
              key={item}
              onPress={() => changeSearchFilter(setModality, item)}
              style={[styles.specialtyChip, modality === item && styles.selectedSpecialtyChip]}
            >
              <Text style={styles.chipText}>{item}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.fieldLabel}>Período</Text>
        <View style={styles.specialties}>
          {[
            ["", "Qualquer período"],
            ["manha", "Manhã"],
            ["tarde", "Tarde"],
            ["noite", "Noite"],
          ].map(([value, label]) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: period === value }}
              key={value || "qualquer"}
              onPress={() => changeSearchFilter(setPeriod, value)}
              style={[styles.specialtyChip, period === value && styles.selectedSpecialtyChip]}
            >
              <Text style={styles.chipText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.fieldLabel}>Ordenação</Text>
        <View style={styles.specialties}>
          {[
            ["relevance", "Relevância"],
            ["nome", "Nome"],
          ].map(([value, label]) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: sortBy === value }}
              key={value}
              onPress={() => changeSearchFilter(setSortBy, value)}
              style={[styles.specialtyChip, sortBy === value && styles.selectedSpecialtyChip]}
            >
              <Text style={styles.chipText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Field autoCapitalize="none" label="Data para consultar horários (AAAA-MM-DD)" onChangeText={setDate} value={date} />
        <ActionButton
          disabled={!selectedSpecialty && !doctorName.trim() && !clinicId && !location.trim() && !modality && !period && !neighborhood.trim() && !coordinates && !radiusKm && !genderPreference}
          label="Pesquisar no diretório"
          loading={busy}
          onPress={() => search(1)}
        />
        <ActionButton
          disabled={busy || (!selectedSpecialty && !doctorName && !clinicId && !location && !modality && !period && !neighborhood && !coordinates && !radiusKm && !genderPreference && sortBy === "relevance")}
          label="Limpar filtros"
          onPress={() => {
            setSelectedSpecialty("");
            setDoctorName("");
            setClinicId("");
            setLocation("");
            setModality("");
            setPeriod("");
            setNeighborhood("");
            setCoordinates(null);
            setRadiusKm("");
            setGenderPreference("");
            setGenderMandatory(false);
            setSortBy("relevance");
            clearSearchResults();
          }}
          secondary
        />
        <Notice error>{error}</Notice>
        <Notice>{message}</Notice>
        <Notice>{bookingMessage}</Notice>
      </Card>

      {availabilityLoading && <ActivityIndicator color={theme.colors.primary} size="large" />}
      {results.length > 0 && (
        <Text style={styles.helper}>
          {pagination.total} {pagination.total === 1 ? "profissional encontrado" : "profissionais encontrados"}
        </Text>
      )}
      {results.map((doctor) => {
        const slots = (availability[doctor.id]?.horarios || []).filter((slot) => slot.disponivel);
        const selectedKey = selectedSlots[doctor.id];
        const slotKey = (slot) => `${slot.hora}|${slot.clinicaId || ""}`;
        const selectedSlot = slots.find((slot) => slotKey(slot) === selectedKey) || slots[0];
        const clinics = (doctor.clinicas || []).map((item) => item.nome).filter(Boolean);
        const locationText = [doctor.localizacao, doctor.cidade, doctor.endereco].filter(Boolean).join(" · ");
        return (
          <Card key={doctor.id}>
            <View style={styles.doctorHeader}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{doctor.nome?.trim()?.[0]?.toUpperCase() || "M"}</Text>
              </View>
              <View style={styles.doctorName}>
                <Text style={styles.sectionTitle}>{doctor.nome}</Text>
                <Text style={styles.specialty}>{doctor.especialidade}</Text>
              </View>
            </View>
            {doctor.crm ? <Text style={styles.helper}>CRM {doctor.crm}</Text> : null}
            {doctor.compatibilidade?.dados_suficientes ? (
              <Text style={styles.helper}>
                {doctor.compatibilidade.pontuacao}% de correspondência com os critérios cadastrados
              </Text>
            ) : null}
            {doctor.compatibilidade?.criterios?.map((criterion) => (
              <Text key={criterion} style={styles.helper}>• {criterion}</Text>
            ))}
            {clinics.length ? <Text style={styles.helper}>{[...new Set(clinics)].join(" · ")}</Text> : null}
            {locationText ? <Text style={styles.helper}>{locationText}</Text> : null}
            {doctor.distanciaKm != null ? (
              <Text style={styles.helper}>
                Aproximadamente {doctor.distanciaKm.toFixed(1)} km em linha reta
              </Text>
            ) : null}
            {doctor.generoProfissional || doctor.genero ? (
              <Text style={styles.helper}>
                Gênero profissional declarado: {doctor.generoProfissional || doctor.genero}
              </Text>
            ) : null}
            {doctor.modalidade ? <Text style={styles.helper}>Modalidade: {Array.isArray(doctor.modalidade) ? doctor.modalidade.join(" · ") : doctor.modalidade}</Text> : null}
            <Text style={styles.helper}>{doctor.justificativa}</Text>
            {availability[doctor.id]?.error ? (
              <Notice error>{availability[doctor.id].error}</Notice>
            ) : slots.length ? (
              <>
                <Text style={styles.helper}>Horários consultados na agenda cadastrada para {date}:</Text>
                <View style={styles.specialties}>
                  {slots.map((slot) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: slotKey(slot) === selectedKey }}
                      key={slotKey(slot)}
                      onPress={() => setSelectedSlots((current) => ({ ...current, [doctor.id]: slotKey(slot) }))}
                      style={[styles.specialtyChip, slotKey(slot) === selectedKey && styles.selectedSpecialtyChip]}
                    >
                      <Text style={styles.chipText}>{slot.hora}{slot.clinicaNome ? ` · ${slot.clinicaNome}` : ""}</Text>
                    </Pressable>
                  ))}
                </View>
                <ActionButton
                  label={`Solicitar consulta ${selectedSlot?.hora || ""}`}
                  loading={bookingId === doctor.id}
                  onPress={() => book(doctor, selectedSlot)}
                />
              </>
            ) : (
              <Text style={styles.helper}>
                {availability[doctor.id]?.estado === "agenda_nao_cadastrada"
                  ? "Este profissional ainda não tem uma agenda real cadastrada."
                  : "Não há horários disponíveis cadastrados para esta data."}
              </Text>
            )}
          </Card>
        );
      })}
      {pagination.total_paginas > 1 && (
        <Card>
          <Text style={styles.helper}>
            Página {pagination.pagina} de {pagination.total_paginas}
          </Text>
          <ActionButton
            disabled={busy || pagination.pagina <= 1}
            label="Página anterior"
            onPress={() => search(pagination.pagina - 1)}
            secondary
          />
          <ActionButton
            disabled={busy || pagination.pagina >= pagination.total_paginas}
            label="Próxima página"
            onPress={() => search(pagination.pagina + 1)}
          />
        </Card>
      )}
      <Text style={styles.disclaimer}>A busca tradicional não faz avaliação clínica. Se houver risco imediato, procure um serviço de emergência.</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { color: theme.colors.text, fontSize: 18, fontWeight: "700" },
  helper: { color: theme.colors.secondary, fontSize: 14, lineHeight: 20 },
  fieldLabel: { color: theme.colors.text, fontSize: 15, fontWeight: "600" },
  specialties: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  specialtyChip: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.small, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: theme.colors.surface },
  selectedSpecialtyChip: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  chipText: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: "600" },
  doctorHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: theme.colors.primarySoft },
  avatarText: { color: theme.colors.primaryDark, fontSize: 20, fontWeight: "700" },
  doctorName: { flex: 1, gap: 4 },
  specialty: { color: theme.colors.primaryDark, fontSize: 15, fontWeight: "600" },
  disclaimer: { paddingHorizontal: 4, color: theme.colors.secondary, fontSize: 13, lineHeight: 20 },
});
